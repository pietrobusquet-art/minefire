import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { soundEngine } from '../game/SoundEngine';
import { AuthUser, SavedProfile } from '../types/game';

interface LoginScreenProps {
  onAuthenticated: (payload: {
    token: string;
    user: AuthUser;
    profile: Partial<SavedProfile> | null;
  }) => void;
}

type AuthMode = 'login' | 'register';

export const LoginScreen: React.FC<LoginScreenProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<AuthMode>('register');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [nameStatus, setNameStatus] = useState<
    | { state: 'idle' }
    | { state: 'checking' }
    | { state: 'available' }
    | { state: 'unavailable'; reason: string }
  >({ state: 'idle' });

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Default to "Entrar" if accounts already exist on the server, else "Criar Conta"
  useEffect(() => {
    let active = true;
    fetch('/api/auth/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { totalPlayers?: number } | null) => {
        if (active && data && typeof data.totalPlayers === 'number' && data.totalPlayers > 0) {
          setMode('login');
        }
      })
      .catch(() => {
        // Ignore network error on initial hint
      });
    return () => {
      active = false;
    };
  }, []);

  // Real-time unique username availability check when creating an account
  useEffect(() => {
    if (mode !== 'register') {
      setNameStatus({ state: 'idle' });
      return;
    }

    const trimmed = username.trim().replace(/\s+/g, ' ');
    if (!trimmed) {
      setNameStatus({ state: 'idle' });
      return;
    }

    if (trimmed.length < 3) {
      setNameStatus({
        state: 'unavailable',
        reason: 'O nome deve ter pelo menos 3 caracteres.',
      });
      return;
    }

    let cancelled = false;
    setNameStatus({ state: 'checking' });

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/auth/check-name?name=${encodeURIComponent(trimmed)}`
        );
        const data = (await res.json()) as { available?: boolean; reason?: string };
        if (cancelled) return;
        if (data.available) {
          setNameStatus({ state: 'available' });
        } else {
          setNameStatus({
            state: 'unavailable',
            reason: data.reason || 'Este nome já está em uso.',
          });
        }
      } catch {
        if (!cancelled) {
          setNameStatus({ state: 'idle' });
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [username, mode]);

  const handleModeSwitch = (nextMode: AuthMode) => {
    soundEngine.playUiClick();
    setMode(nextMode);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanedName = username.trim().replace(/\s+/g, ' ');
    if (cleanedName.length < 3) {
      setErrorMsg('Digite um nome de jogador com pelo menos 3 caracteres.');
      return;
    }
    if (password.length < 4) {
      setErrorMsg('A senha deve ter pelo menos 4 caracteres.');
      return;
    }
    if (mode === 'register') {
      if (password !== confirmPassword) {
        setErrorMsg('As senhas não coincidem.');
        return;
      }
      if (nameStatus.state === 'unavailable') {
        setErrorMsg(nameStatus.reason);
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: cleanedName,
          password,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: AuthUser;
        profile?: Partial<SavedProfile> | null;
        error?: string;
      };

      if (!res.ok || !data.token || !data.user) {
        setErrorMsg(data.error || 'Não foi possível concluir o acesso.');
        setSubmitting(false);
        return;
      }

      soundEngine.playReadyUp();
      onAuthenticated({
        token: data.token,
        user: data.user,
        profile: data.profile ?? null,
      });
    } catch {
      setErrorMsg('Erro de conexão com o servidor. Tente novamente.');
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060B18]/78 backdrop-blur-md p-4">
      <div className="w-full max-w-md bg-gradient-to-b from-[#0E1528]/98 to-[#090E1B]/98 border-2 border-amber-400/50 shadow-[0_24px_70px_rgba(0,0,0,0.85)] overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-300" />

        <div className="p-6 sm:p-7 space-y-6">
          {/* Brand Header */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-2.5 justify-center">
              <div className="bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 font-display text-2xl font-extrabold italic px-2.5 py-0.5">
                FFZ
              </div>
              <div className="font-display text-4xl font-extrabold italic tracking-wider text-white">
                FORT<span className="text-amber-400">FIRE</span>
              </div>
            </div>
            <p className="text-xs text-slate-300 max-w-xs mx-auto leading-relaxed">
              Entre com sua conta ou crie um nome único para salvar suas skins, V-Bucks e vitórias.
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#070B16] border border-white/10">
            <button
              type="button"
              onClick={() => handleModeSwitch('login')}
              className={`py-2.5 px-3 flex items-center justify-center gap-2 text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-gradient-to-b from-amber-300 to-orange-400 text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <LogIn className="w-4 h-4" />
              <span>Entrar</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('register')}
              className={`py-2.5 px-3 flex items-center justify-center gap-2 text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-gradient-to-b from-amber-300 to-orange-400 text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>Criar Conta</span>
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="login-username"
                className="block text-xs font-bold uppercase tracking-wider text-slate-200"
              >
                Nome de Jogador (Único)
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-username"
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setErrorMsg(null);
                  }}
                  maxLength={18}
                  autoComplete="username"
                  autoFocus
                  placeholder="Ex: LoboTatico_BR"
                  className="w-full bg-[#060A14] border border-white/15 focus:border-amber-400 pl-10 pr-4 py-3 text-sm font-semibold text-white placeholder:text-slate-500 outline-none transition-colors"
                />
              </div>

              {mode === 'register' && nameStatus.state !== 'idle' && (
                <div
                  className={`flex items-center gap-1.5 text-xs font-semibold pt-0.5 ${
                    nameStatus.state === 'available'
                      ? 'text-emerald-400'
                      : nameStatus.state === 'checking'
                      ? 'text-sky-300'
                      : 'text-rose-400'
                  }`}
                >
                  {nameStatus.state === 'checking' && (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>Verificando disponibilidade do nome...</span>
                    </>
                  )}
                  {nameStatus.state === 'available' && (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Nome disponível! Ninguém mais usa esse nome.</span>
                    </>
                  )}
                  {nameStatus.state === 'unavailable' && (
                    <>
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{nameStatus.reason}</span>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-bold uppercase tracking-wider text-slate-200"
              >
                Senha
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrorMsg(null);
                  }}
                  maxLength={64}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  placeholder="Mínimo 4 caracteres"
                  className="w-full bg-[#060A14] border border-white/15 focus:border-amber-400 pl-10 pr-11 py-3 text-sm font-semibold text-white placeholder:text-slate-500 outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="login-confirm-password"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-200"
                >
                  Confirmar Senha
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setErrorMsg(null);
                    }}
                    maxLength={64}
                    autoComplete="new-password"
                    placeholder="Repita sua senha"
                    className="w-full bg-[#060A14] border border-white/15 focus:border-amber-400 pl-10 pr-4 py-3 text-sm font-semibold text-white placeholder:text-slate-500 outline-none transition-colors"
                  />
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 bg-rose-500/15 border border-rose-400/50 px-3.5 py-2.5 text-xs font-semibold text-rose-200"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={
                submitting ||
                (mode === 'register' &&
                  (nameStatus.state === 'unavailable' || nameStatus.state === 'checking'))
              }
              className="w-full py-3.5 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 hover:brightness-105 border border-amber-100 text-slate-950 font-display text-2xl font-extrabold italic uppercase tracking-wider shadow-[0_0_28px_rgba(245,158,11,0.4)] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed transition-all"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Conectando...</span>
                </>
              ) : mode === 'register' ? (
                <span>Criar Conta e Entrar</span>
              ) : (
                <span>Entrar no Lobby</span>
              )}
            </button>
          </form>

          <div className="flex items-center justify-center gap-2 pt-2 border-t border-white/10 text-[11px] text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Nomes duplicados são bloqueados automaticamente.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
