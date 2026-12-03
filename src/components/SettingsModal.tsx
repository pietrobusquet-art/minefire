import React, { useEffect, useState } from 'react';
import { Monitor, Volume2, Gamepad2, Keyboard, Globe, RotateCcw, X, Check } from 'lucide-react';
import { DEFAULT_SETTINGS, formatKeyCode } from '../data/catalog';
import { soundEngine } from '../game/SoundEngine';
import { GameSettings, Keybinds } from '../types/game';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (next: GameSettings) => void;
  onClose: () => void;
}

type SettingsTab = 'video' | 'audio' | 'jogo' | 'controles' | 'conta';

const KEYBIND_LABELS: { key: keyof Keybinds; label: string }[] = [
  { key: 'forward', label: 'Avançar' },
  { key: 'backward', label: 'Recuar' },
  { key: 'left', label: 'Mover à Esquerda' },
  { key: 'right', label: 'Mover à Direita' },
  { key: 'jump', label: 'Pular / Asa-Delta' },
  { key: 'sprint', label: 'Correr (Sprint)' },
  { key: 'crouch', label: 'Agachar / Deslizar' },
  { key: 'interact', label: 'Interagir / Pegar' },
  { key: 'reload', label: 'Recarregar Arma' },
  { key: 'buildToggle', label: 'Alternar Parede de Gel' },
  { key: 'buildWall', label: 'Equipar Parede de Gel' },
  { key: 'buildRamp', label: 'Gel Compactado Rápido' },
  { key: 'buildFloor', label: 'Gel Azul Rápido' },
  { key: 'buildRoof', label: 'Gel Comum Rápido' },
  { key: 'editBuild', label: 'Recolher Parede de Gel' },
  { key: 'switchMaterial', label: 'Trocar Tipo de Gelo' },
  { key: 'openCrafting', label: 'Abrir Bancada de Crafting' },
  { key: 'placeCrafted', label: 'Construir Bloco/Estrutura Voxel' },
  { key: 'emote', label: 'Roda de Gesto / Dança' },
  { key: 'usePower', label: 'Ativar Poder do Personagem' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onUpdate, onClose }) => {
  const [tab, setTab] = useState<SettingsTab>('video');
  const [draft, setDraft] = useState<GameSettings>(settings);
  const [listeningKey, setListeningKey] = useState<keyof Keybinds | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    if (!listeningKey) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code !== 'Escape') {
        setDraft((prev) => ({
          ...prev,
          keybinds: { ...prev.keybinds, [listeningKey]: e.code },
        }));
      }
      setListeningKey(null);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [listeningKey]);

  const applyChanges = () => {
    soundEngine.playUiClick();
    onUpdate(draft);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1600);
  };

  const resetTab = () => {
    soundEngine.playUiClick();
    setDraft(DEFAULT_SETTINGS);
    onUpdate(DEFAULT_SETTINGS);
  };

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'video', label: 'Vídeo', icon: <Monitor className="w-4 h-4" /> },
    { id: 'audio', label: 'Áudio', icon: <Volume2 className="w-4 h-4" /> },
    { id: 'jogo', label: 'Jogo', icon: <Gamepad2 className="w-4 h-4" /> },
    { id: 'controles', label: 'Mouse e Teclado', icon: <Keyboard className="w-4 h-4" /> },
    { id: 'conta', label: 'Conta e Região', icon: <Globe className="w-4 h-4" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040816]/90 p-4 md:p-8">
      <div className="w-full max-w-5xl h-[85vh] bg-[#0B142E] border border-sky-400/25 flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#0F1B3D]">
          <div className="flex items-center gap-4">
            <h2 className="font-display text-3xl font-extrabold italic tracking-wide text-white uppercase">
              Configurações
            </h2>
            <span className="text-xs text-sky-300/80">
              Ajuste gráficos, áudio, jogabilidade e mapeamento de teclas
            </span>
          </div>
          <button
            onClick={() => {
              soundEngine.playUiClick();
              onClose();
            }}
            className="p-2 text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Fechar Configurações"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-2 px-6 py-3 border-b border-white/10 bg-[#091128] overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                soundEngine.playUiClick();
                setTab(t.id);
              }}
              className={`flex items-center gap-2 px-4 py-2 text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-sky-400 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {tab === 'video' && (
            <div className="space-y-3">
              <SectionTitle title="Exibição e Qualidade Gráfica" />
              <SelectRow
                label="Predefinição de Qualidade"
                value={draft.quality}
                options={[
                  { value: 'baixa', label: 'Baixa (Máximo FPS)' },
                  { value: 'media', label: 'Média' },
                  { value: 'alta', label: 'Alta (Recomendado)' },
                  { value: 'epica', label: 'Épica' },
                ]}
                onChange={(v) => setDraft({ ...draft, quality: v as GameSettings['quality'] })}
              />
              <SliderRow
                label="Campo de Visão (FOV)"
                value={draft.fov}
                min={70}
                max={110}
                unit="°"
                onChange={(v) => setDraft({ ...draft, fov: v })}
              />
              <SelectRow
                label="Limite de Taxa de Quadros (FPS)"
                value={String(draft.fpsLimit)}
                options={[
                  { value: '30', label: '30 FPS' },
                  { value: '60', label: '60 FPS' },
                  { value: '120', label: '120 FPS' },
                  { value: '0', label: 'Ilimitado' },
                ]}
                onChange={(v) => setDraft({ ...draft, fpsLimit: Number(v) as GameSettings['fpsLimit'] })}
              />
              <ToggleRow
                label="Sombras Dinâmicas em Tempo Real"
                value={draft.shadows}
                onChange={(v) => setDraft({ ...draft, shadows: v })}
              />
              <ToggleRow
                label="Exibir Contador de FPS na Partida"
                value={draft.showFps}
                onChange={(v) => setDraft({ ...draft, showFps: v })}
              />
              <SliderRow
                label="Brilho da Cena"
                value={draft.brightness}
                min={80}
                max={125}
                unit="%"
                onChange={(v) => setDraft({ ...draft, brightness: v })}
              />
            </div>
          )}

          {tab === 'audio' && (
            <div className="space-y-3">
              <SectionTitle title="Mixagem e Acessibilidade Sonora" />
              <SliderRow
                label="Volume Geral"
                value={draft.masterVolume}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => setDraft({ ...draft, masterVolume: v })}
              />
              <SliderRow
                label="Efeitos Sonoros (Tiros, Construção, Baús)"
                value={draft.sfxVolume}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => setDraft({ ...draft, sfxVolume: v })}
              />
              <SliderRow
                label="Música de Gestos e Lobby"
                value={draft.musicVolume}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => setDraft({ ...draft, musicVolume: v })}
              />
              <ToggleRow
                label="Visualizar Efeitos Sonoros (Radar Radial na Mira)"
                value={draft.visualizeSfx}
                onChange={(v) => setDraft({ ...draft, visualizeSfx: v })}
              />
            </div>
          )}

          {tab === 'jogo' && (
            <div className="space-y-3">
              <SectionTitle title="Combate, Saque e Construção" />
              <ToggleRow
                label="Disparada Automática (Auto-Sprint)"
                value={draft.autoSprint}
                onChange={(v) => setDraft({ ...draft, autoSprint: v })}
              />
              <ToggleRow
                label="Coleta Automática de Armas e Suprimentos"
                value={draft.autoPickup}
                onChange={(v) => setDraft({ ...draft, autoPickup: v })}
              />
              <ToggleRow
                label="Construção Turbo (Segurar Clique para Construir)"
                value={draft.turboBuild}
                onChange={(v) => setDraft({ ...draft, turboBuild: v })}
              />
              <ToggleRow
                label="Exibir Indicadores Numéricos de Dano"
                value={draft.damageNumbers}
                onChange={(v) => setDraft({ ...draft, damageNumbers: v })}
              />
            </div>
          )}

          {tab === 'controles' && (
            <div className="space-y-4">
              <SectionTitle title="Sensibilidade do Mouse" />
              <SliderRow
                label="Sensibilidade Eixo X"
                value={Math.round(draft.sensX * 100)}
                min={20}
                max={250}
                unit="%"
                onChange={(v) => setDraft({ ...draft, sensX: v / 100 })}
              />
              <SliderRow
                label="Sensibilidade Eixo Y"
                value={Math.round(draft.sensY * 100)}
                min={20}
                max={250}
                unit="%"
                onChange={(v) => setDraft({ ...draft, sensY: v / 100 })}
              />
              <SliderRow
                label="Sensibilidade ao Mirar (ADS)"
                value={Math.round(draft.adsSens * 100)}
                min={20}
                max={150}
                unit="%"
                onChange={(v) => setDraft({ ...draft, adsSens: v / 100 })}
              />
              <SelectRow
                label="Modo de Mira (Estilo Free Fire)"
                value={draft.aimMode || 'padrao'}
                options={[
                  { value: 'padrao', label: 'Mira Padrão (Puxa no Alvo / Capa)' },
                  { value: 'precisa', label: 'Precisa ao Mirar (Assistência só na Mira)' },
                  { value: 'controle_total', label: 'Controle Total (100% Manual)' },
                ]}
                onChange={(v) =>
                  setDraft({ ...draft, aimMode: v as NonNullable<GameSettings['aimMode']> })
                }
              />
              <ToggleRow
                label="Inverter Eixo Y"
                value={draft.invertY}
                onChange={(v) => setDraft({ ...draft, invertY: v })}
              />

              <SectionTitle title="Mapeamento de Teclas (Clique para alterar)" />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {KEYBIND_LABELS.map((item) => {
                  const isListening = listeningKey === item.key;
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between px-4 py-2.5 bg-white/5 border border-white/10"
                    >
                      <span className="text-sm text-slate-200">{item.label}</span>
                      <button
                        onClick={() => setListeningKey(item.key)}
                        className={`min-w-[92px] px-3 py-1.5 text-xs font-mono-num font-bold uppercase cursor-pointer transition-colors ${
                          isListening
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-[#172554] text-sky-300 border border-sky-400/30 hover:bg-sky-400/20'
                        }`}
                      >
                        {isListening ? 'Pressione...' : formatKeyCode(draft.keybinds[item.key])}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'conta' && (
            <div className="space-y-3">
              <SectionTitle title="Pareamento e Privacidade" />
              <SelectRow
                label="Região de Pareamento"
                value={draft.region}
                options={[
                  { value: 'SA', label: 'Brasil (SA) · 18ms' },
                  { value: 'NAE', label: 'América do Norte Leste · 115ms' },
                  { value: 'EU', label: 'Europa · 165ms' },
                ]}
                onChange={(v) => setDraft({ ...draft, region: v as GameSettings['region'] })}
              />
              <ToggleRow
                label="Modo Anônimo (Ocultar Nome no Feed de Eliminações)"
                value={draft.anonymousMode}
                onChange={(v) => setDraft({ ...draft, anonymousMode: v })}
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-white/10 bg-[#0F1B3D]">
          <button
            onClick={resetTab}
            className="flex items-center gap-2 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-300 bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restaurar Padrão</span>
          </button>

          <div className="flex items-center gap-3">
            {savedToast && (
              <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                <Check className="w-4 h-4" />
                Alterações aplicadas
              </span>
            )}
            <button
              onClick={applyChanges}
              className="px-6 py-2.5 text-sm font-display font-extrabold italic uppercase tracking-wider bg-sky-400 text-slate-950 hover:bg-sky-300 transition-colors cursor-pointer"
            >
              Aplicar
            </button>
            <button
              onClick={() => {
                onUpdate(draft);
                onClose();
              }}
              className="px-6 py-2.5 text-sm font-display font-extrabold italic uppercase tracking-wider bg-yellow-400 text-slate-950 hover:bg-yellow-300 transition-colors cursor-pointer"
            >
              Salvar e Voltar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const SectionTitle: React.FC<{ title: string }> = ({ title }) => (
  <h3 className="text-xs font-bold uppercase tracking-widest text-sky-300 pt-2 pb-1 border-b border-white/10">
    {title}
  </h3>
);

const ToggleRow: React.FC<{ label: string; value: boolean; onChange: (v: boolean) => void }> = ({
  label,
  value,
  onChange,
}) => (
  <div className="flex items-center justify-between px-4 py-3 bg-white/5 border border-white/10">
    <span className="text-sm font-medium text-slate-200">{label}</span>
    <div className="flex items-center gap-1 bg-[#080E1E] p-1 border border-white/10">
      <button
        onClick={() => {
          soundEngine.playUiClick();
          onChange(false);
        }}
        className={`px-3 py-1 text-xs font-bold uppercase cursor-pointer transition-colors ${
          !value ? 'bg-slate-600 text-white' : 'text-slate-400 hover:text-white'
        }`}
      >
        Desligado
      </button>
      <button
        onClick={() => {
          soundEngine.playUiClick();
          onChange(true);
        }}
        className={`px-3 py-1 text-xs font-bold uppercase cursor-pointer transition-colors ${
          value ? 'bg-sky-400 text-slate-950' : 'text-slate-400 hover:text-white'
        }`}
      >
        Ligado
      </button>
    </div>
  </div>
);

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, unit, onChange }) => (
  <div className="flex items-center justify-between gap-6 px-4 py-3 bg-white/5 border border-white/10">
    <span className="text-sm font-medium text-slate-200">{label}</span>
    <div className="flex items-center gap-4 w-64">
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-sky-400 cursor-pointer"
      />
      <span className="w-14 text-right text-sm font-mono-num font-bold text-sky-300">
        {value}
        {unit}
      </span>
    </div>
  </div>
);

const SelectRow: React.FC<{
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}> = ({ label, value, options, onChange }) => (
  <div className="flex items-center justify-between px-4 py-3 bg-white/5 border border-white/10">
    <span className="text-sm font-medium text-slate-200">{label}</span>
    <select
      value={value}
      onChange={(e) => {
        soundEngine.playUiClick();
        onChange(e.target.value);
      }}
      className="bg-[#0F1B3D] text-white text-sm font-semibold px-3 py-1.5 border border-sky-400/30 outline-none cursor-pointer"
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  </div>
);
