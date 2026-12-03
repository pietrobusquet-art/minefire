import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

interface StoredAccount {
  id: string;
  username: string;
  normalizedUsername: string;
  passwordHash: string;
  passwordSalt: string;
  createdAt: number;
  profile: Record<string, unknown> | null;
}

interface AccountsStore {
  accounts: Record<string, StoredAccount>;
}

interface AuthenticatedRequest extends Request {
  authUser?: StoredAccount;
}

const PORT = Number(process.env.PORT || 3000);
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(process.cwd(), 'data');
const ACCOUNTS_FILE = path.resolve(DATA_DIR, 'accounts.json');
if (!ACCOUNTS_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid accounts storage path');
}

const RESERVED_NAMES = new Set([
  'voce',
  'você',
  'jogador anonimo',
  'jogador anônimo',
  'sistema',
  'oponente_1v1',
]);

function loadStore(): AccountsStore {
  try {
    if (!fs.existsSync(ACCOUNTS_FILE)) {
      return { accounts: {} };
    }
    const raw = fs.readFileSync(ACCOUNTS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AccountsStore>;
    if (parsed && parsed.accounts && typeof parsed.accounts === 'object') {
      return { accounts: parsed.accounts };
    }
  } catch (err) {
    console.error('Failed to load accounts store:', err);
  }
  return { accounts: {} };
}

function saveStore(store: AccountsStore): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = path.resolve(DATA_DIR, `accounts.${process.pid}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp accounts storage path');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpFile, ACCOUNTS_FILE);
}

const store: AccountsStore = loadStore();

function sanitizeUsername(
  raw: unknown
): { ok: true; username: string; normalized: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Nome de jogador inválido.' };
  }
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 3) {
    return { ok: false, error: 'O nome deve ter pelo menos 3 caracteres.' };
  }
  if (trimmed.length > 18) {
    return { ok: false, error: 'O nome deve ter no máximo 18 caracteres.' };
  }
  if (!/^[a-zA-Z0-9_.\-\u00C0-\u024F ]+$/.test(trimmed)) {
    return { ok: false, error: 'Use apenas letras, números, espaços, _ , - ou .' };
  }
  const normalized = trimmed.toLowerCase();
  if (RESERVED_NAMES.has(normalized)) {
    return { ok: false, error: 'Este nome é reservado pelo sistema. Escolha outro.' };
  }
  return { ok: true, username: trimmed, normalized };
}

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signToken(userId: string, normalizedUsername: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      uname: normalizedUsername,
      exp: Date.now() + SESSION_TTL_MS,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): { sub: string; uname: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: unknown;
      uname?: unknown;
      exp?: unknown;
    };
    if (
      typeof decoded.sub !== 'string' ||
      typeof decoded.uname !== 'string' ||
      typeof decoded.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > decoded.exp) return null;
    return { sub: decoded.sub, uname: decoded.uname };
  } catch {
    return null;
  }
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sessão não autenticada.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const claims = verifyToken(token);
  if (!claims) {
    res.status(401).json({ error: 'Sessão expirada ou inválida. Faça login novamente.' });
    return;
  }
  const account = store.accounts[claims.uname];
  if (!account || account.id !== claims.sub) {
    res.status(401).json({ error: 'Conta não encontrada.' });
    return;
  }
  req.authUser = account;
  next();
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/auth/status', (_req: Request, res: Response) => {
    res.json({ totalPlayers: Object.keys(store.accounts).length });
  });

  app.get('/api/auth/check-name', (req: Request, res: Response) => {
    const check = sanitizeUsername(req.query.name);
    if (!check.ok) {
      res.json({ available: false, reason: check.error });
      return;
    }
    if (store.accounts[check.normalized]) {
      res.json({
        available: false,
        normalized: check.normalized,
        reason: 'Este nome já está em uso. Escolha outro nome único.',
      });
      return;
    }
    res.json({ available: true, normalized: check.normalized });
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const body = isPlainObject(req.body) ? req.body : {};
    const nameCheck = sanitizeUsername(body.username);
    if (!nameCheck.ok) {
      res.status(400).json({ error: nameCheck.error });
      return;
    }
    const password = body.password;
    if (typeof password !== 'string' || password.length < 4 || password.length > 64) {
      res.status(400).json({ error: 'A senha deve ter entre 4 e 64 caracteres.' });
      return;
    }

    if (store.accounts[nameCheck.normalized]) {
      res.status(409).json({
        error: 'Este nome já está em uso. Não é permitido criar duas contas com o mesmo nome.',
      });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const account: StoredAccount = {
      id: `usr_${crypto.randomUUID()}`,
      username: nameCheck.username,
      normalizedUsername: nameCheck.normalized,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: Date.now(),
      profile: null,
    };

    store.accounts[nameCheck.normalized] = account;
    saveStore(store);

    const token = signToken(account.id, account.normalizedUsername);
    res.status(201).json({
      token,
      user: { id: account.id, username: account.username },
      profile: account.profile,
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = isPlainObject(req.body) ? req.body : {};
    if (typeof body.username !== 'string' || typeof body.password !== 'string') {
      res.status(400).json({ error: 'Informe nome de jogador e senha.' });
      return;
    }
    const normalized = body.username.trim().replace(/\s+/g, ' ').toLowerCase();
    const account = store.accounts[normalized];
    if (!account || !verifyPassword(body.password, account.passwordSalt, account.passwordHash)) {
      res.status(401).json({ error: 'Nome de jogador ou senha incorretos.' });
      return;
    }

    const token = signToken(account.id, account.normalizedUsername);
    res.json({
      token,
      user: { id: account.id, username: account.username },
      profile: account.profile,
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const account = req.authUser!;
    res.json({
      user: { id: account.id, username: account.username },
      profile: account.profile,
    });
  });

  app.put('/api/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const account = req.authUser!;
    const body = isPlainObject(req.body) ? req.body : {};
    if (!isPlainObject(body.profile)) {
      res.status(400).json({ error: 'Perfil inválido.' });
      return;
    }
    const serialized = JSON.stringify(body.profile);
    if (serialized.length > 200_000) {
      res.status(413).json({ error: 'Dados do perfil excedem o limite permitido.' });
      return;
    }

    account.profile = body.profile;
    saveStore(store);
    res.json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FortFire server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FortFire server:', err);
  process.exit(1);
});
