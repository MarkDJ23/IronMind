import { useState, useEffect, useCallback } from 'react';
import type {
  ChatMessage, CharacterState, MoveRequiredResponse,
  ProgressTrack, RollResult, CreateCampaignRequest,
} from './types/game';
import {
  fetchState, sendMessage, sendRoll, resetSession,
  createCampaign, patchCharacter, setProgress, tickProgress,
  type StreamCallbacks, type TokenUsage,
} from './services/api';
import { refreshTokens, logout as authLogout } from './services/auth';
import type { UserInfo, AuthResponse } from './services/auth';
import { StatBar } from './components/StatBar';
import { ChatFeed } from './components/ChatFeed';
import { PlayerInput } from './components/PlayerInput';
import { DiceOverlay } from './components/DiceOverlay';
import { ProgressToast } from './components/ProgressToast';
import { MovePalette, type PaletteMove } from './components/MovePalette';
import { CampaignMenu } from './components/CampaignMenu';
import { CreateWizard } from './components/CreateWizard';
import { LoginPage } from './components/LoginPage';
import { SignupPage } from './components/SignupPage';
import { SettingsPanel, loadUiSize, applyUiSize, loadModel, saveModel, type UiSize } from './components/SettingsPanel';
import { Journal } from './components/Journal';
import { OocPanel } from './components/OocPanel';
import { OraclePanel } from './components/OraclePanel';
import { fetchJournal, type JournalTrack } from './services/api';
import './App.css';

type View = 'login' | 'signup' | 'menu' | 'wizard' | 'playing';

function makeId() {
  return Math.random().toString(36).slice(2);
}

function getPinnedIds(campaignId: string): string[] {
  try {
    return JSON.parse(localStorage.getItem(`ironmind-pinned-${campaignId}`) ?? '[]');
  } catch { return []; }
}

function savePinnedIds(campaignId: string, ids: string[]) {
  localStorage.setItem(`ironmind-pinned-${campaignId}`, JSON.stringify(ids));
}

const DEFAULT_CHARACTER: CharacterState = {
  name: '',
  edge: 2, heart: 1, iron: 3, shadow: 1, wits: 2,
  health: 5, spirit: 5, supply: 5,
  momentum: 2, momentumMax: 10,
  conditions: [],
};

function PinnedTrackCard({
  track, campaignId, onUnpin, onUpdate,
}: {
  track: JournalTrack;
  campaignId: string;
  onUnpin: () => void;
  onUpdate: (progress: number) => void;
}) {
  const boxes = Math.floor(track.progress / 4);
  const partialTicks = track.progress % 4;

  const handleTick = async () => {
    const res = await tickProgress(campaignId, track.id);
    onUpdate(res.progress);
  };

  const handleBoxClick = async (i: number) => {
    const isFilled = i < boxes;
    const newProgress = isFilled ? i * 4 : (i + 1) * 4;
    const res = await setProgress(campaignId, track.id, newProgress);
    onUpdate(res.progress);
  };

  return (
    <div className="pinned-card">
      <div className="pinned-card-row">
        <span className="pinned-card-name">{track.name}</span>
        <span className="pinned-card-meta">{track.rank}</span>
        <button className="pinned-card-unpin" onClick={onUnpin} title="Unpin">✕</button>
      </div>
      <div className="pinned-card-row">
        <div className="pinned-card-boxes">
          {Array.from({ length: 10 }, (_, i) => {
            const filled = i < boxes;
            const partial = i === boxes && partialTicks > 0;
            return (
              <div
                key={i}
                className={`pinned-box${filled ? ' filled' : partial ? ' partial' : ''}`}
                onClick={() => handleBoxClick(i)}
              >
                {partial && <span className="pinned-box-ticks">{partialTicks}</span>}
              </div>
            );
          })}
        </div>
        <button className="pinned-card-tick" onClick={handleTick}>Mark</button>
      </div>
    </div>
  );
}

export default function App() {
  const [view, setView] = useState<View>('login');
  const [authUser, setAuthUser] = useState<UserInfo | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [oocOpen, setOocOpen] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);
  const [oracleOpen, setOracleOpen] = useState(false);
  const [uiSize, setUiSize] = useState<UiSize>(() => {
    const saved = loadUiSize();
    applyUiSize(saved);
    return saved;
  });
  const [model, setModel] = useState<string>(loadModel);
  const [tokenUsage, setTokenUsage] = useState<TokenUsage>({ input: 0, output: 0 });

  function handleSizeChange(s: UiSize) {
    setUiSize(s);
    applyUiSize(s);
  }

  function handleModelChange(m: string) {
    setModel(m);
    saveModel(m);
  }

  const [character, setCharacter] = useState<CharacterState>(DEFAULT_CHARACTER);
  const [activeCombat, setActiveCombat] = useState<ProgressTrack | null>(null);
  const [activeVows, setActiveVows] = useState<ProgressTrack[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [pendingMove, setPendingMove] = useState<MoveRequiredResponse | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastKey, setToastKey] = useState(0);
  const [pinnedTracks, setPinnedTracks] = useState<JournalTrack[]>([]);
  const [includeDelve, setIncludeDelve] = useState(false);

  useEffect(() => {
    refreshTokens()
      .then(auth => {
        if (auth) {
          setAuthUser(auth.user);
          setView('menu');
        }
      })
      .catch(() => {})
      .finally(() => setAuthLoading(false));
  }, []);

  function handleAuth(auth: AuthResponse) {
    setAuthUser(auth.user);
    setView('menu');
  }

  async function handleLogout() {
    await authLogout();
    setAuthUser(null);
    setCampaignId(null);
    setView('login');
  }

  useEffect(() => {
    if (view !== 'playing' || !campaignId) return;
    fetchState(campaignId).then(state => {
      setCharacter(state.character);
      setActiveCombat(state.activeCombat);
      setActiveVows(state.activeVows ?? []);
      setIncludeDelve(state.includeDelve ?? false);
    }).catch(() => {});
    const ids = getPinnedIds(campaignId);
    if (ids.length > 0) {
      fetchJournal(campaignId).then(j => {
        setPinnedTracks(j.progressTracks.filter(t => ids.includes(t.id)));
      }).catch(() => {});
    }
  }, [view, campaignId]);

  function handleSelectCampaign(id: string) {
    setCampaignId(id);
    setMessages([]);
    setStreaming('');
    setWaiting(false);
    setPendingMove(null);
    setActiveCombat(null);
    setActiveVows([]);
    setPinnedTracks([]);
    setCharacter(DEFAULT_CHARACTER);
    setTokenUsage({ input: 0, output: 0 });
    setOocOpen(false);
    setProgressOpen(false);
    setView('playing');
  }

  async function handleCreate(req: CreateCampaignRequest) {
    const id = await createCampaign(req);
    handleSelectCampaign(id);
  }

  const finalizeAssistantMessage = (content: string) => {
    setStreaming('');
    const prose = content.replace(/\n?```json[\s\S]*?```\s*/g, '').trim();
    if (!prose) return;
    setMessages(prev => [...prev, { id: makeId(), role: 'assistant', content: prose }]);
  };

  const handlePlayerMessage = useCallback(async (text: string) => {
    if (!campaignId) return;
    setWaiting(true);
    setMessages(prev => [...prev, { id: makeId(), role: 'user', content: text }]);

    let acc = '';
    const streamCallbacks: StreamCallbacks = {
      onText: (chunk) => {
        acc += chunk;
        const jsonStart = acc.indexOf('\n```json');
        setStreaming(jsonStart >= 0 ? acc.slice(0, jsonStart) : acc);
      },
      onState: (state) => {
        setCharacter(state.character);
        setActiveCombat(state.activeCombat);
        setActiveVows(state.activeVows ?? []);
        if (state.progressToast) {
          setToastMessage(state.progressToast);
          setToastKey(k => k + 1);
        }
      },
      onUsage: (u) => setTokenUsage(prev => ({ input: prev.input + u.input, output: prev.output + u.output })),
      onModelDowngrade: () => { setToastMessage('Opus balance empty — using Sonnet'); setToastKey(k => k + 1); },
      onDone: () => { finalizeAssistantMessage(acc); setWaiting(false); },
      onError: () => { finalizeAssistantMessage(acc || 'Connection error — is the API server running?'); setWaiting(false); },
    };

    const moveResponse = await sendMessage(campaignId, text, streamCallbacks, model);
    if (moveResponse) {
      setPendingMove(moveResponse);
      setWaiting(false);
    }
  }, [campaignId, model]);

  const handleRoll = useCallback(async (
    move: MoveRequiredResponse,
    rollResult: RollResult & { actionDie: number; challengeDice: [number, number] }
  ) => {
    if (!campaignId) return;
    setPendingMove(null);
    setWaiting(true);

    const rollLabel = `${move.moveName} — ${move.stat} (${rollResult.statValue}) + ${rollResult.bonus} fwd`;
    setMessages(prev => [...prev, {
      id: makeId(),
      role: 'user',
      content: `[${rollLabel}]`,
      rollResult,
    }]);

    let acc = '';
    let followUp: MoveRequiredResponse | null = null;
    await new Promise<void>((resolve) => {
      sendRoll(campaignId, {
        pendingContent: move.pendingContent,
        moveId: move.moveId,
        statUsed: move.stat === 'any' ? 'wits' : move.stat,
        statValue: rollResult.statValue,
        bonus: rollResult.bonus,
        actionDie: rollResult.actionDie,
        challengeDice: rollResult.challengeDice,
      }, {
        onText: (chunk) => {
          acc += chunk;
          const jsonStart = acc.indexOf('\n```json');
          setStreaming(jsonStart >= 0 ? acc.slice(0, jsonStart) : acc);
        },
        onState: (state) => {
          setCharacter(state.character);
          setActiveCombat(state.activeCombat);
          setActiveVows(state.activeVows ?? []);
          if (state.progressToast) {
            setToastMessage(state.progressToast);
            setToastKey(k => k + 1);
          }
        },
        onUsage: (u) => setTokenUsage(prev => ({ input: prev.input + u.input, output: prev.output + u.output })),
        onModelDowngrade: () => { setToastMessage('Opus balance empty — using Sonnet'); setToastKey(k => k + 1); },
        onFollowUpMove: (m) => { followUp = m; },
        onDone: resolve,
        onError: resolve,
      }, model);
    });

    finalizeAssistantMessage(acc);
    if (followUp) {
      setPendingMove(followUp);
    }
    setWaiting(false);
  }, [campaignId, model]);

  const handlePaletteRollMove = useCallback((move: PaletteMove, statValue: number) => {
    setPendingMove({
      moveId: move.id,
      moveName: move.name,
      trigger: move.trigger,
      stat: move.stat,
      statValue,
      pendingContent: move.name,
    });
  }, []);

  const handleMeterChange = useCallback((meter: 'health' | 'spirit' | 'supply', value: number) => {
    if (!campaignId) return;
    setCharacter(prev => ({ ...prev, [meter]: value }));
    patchCharacter(campaignId, { [meter]: value });
  }, [campaignId]);

  const handleMomentumChange = useCallback((value: number) => {
    if (!campaignId) return;
    setCharacter(prev => ({ ...prev, momentum: value }));
    patchCharacter(campaignId, { momentum: value });
  }, [campaignId]);

  const handlePin = useCallback((track: JournalTrack) => {
    if (!campaignId) return;
    setPinnedTracks(prev => {
      if (prev.some(t => t.id === track.id)) return prev;
      return [...prev, track];
    });
    const ids = getPinnedIds(campaignId);
    if (!ids.includes(track.id)) {
      savePinnedIds(campaignId, [...ids, track.id]);
    }
  }, [campaignId]);

  const handleUnpin = useCallback((trackId: string) => {
    if (!campaignId) return;
    setPinnedTracks(prev => prev.filter(t => t.id !== trackId));
    const ids = getPinnedIds(campaignId).filter(id => id !== trackId);
    savePinnedIds(campaignId, ids);
  }, [campaignId]);

  const handlePinnedTrackUpdate = useCallback((trackId: string, progress: number) => {
    setPinnedTracks(prev => prev.map(t => t.id === trackId ? { ...t, progress } : t));
  }, []);

  const handleReset = async () => {
    if (!campaignId) return;
    await resetSession(campaignId).catch(() => {});
    setCharacter(DEFAULT_CHARACTER);
    setActiveCombat(null);
    setActiveVows([]);
    setMessages([]);
    setStreaming('');
    setWaiting(false);
    setPendingMove(null);
    setTokenUsage({ input: 0, output: 0 });
  };

  const handleBackToMenu = () => {
    setView('menu');
    setCampaignId(null);
  };

  if (authLoading) {
    return <div className="auth-page"><p style={{ color: 'var(--text-muted)' }}>Loading...</p></div>;
  }

  if (view === 'login') {
    return <LoginPage onLogin={handleAuth} onSignup={() => setView('signup')} />;
  }

  if (view === 'signup') {
    return <SignupPage onRegister={handleAuth} onLogin={() => setView('login')} />;
  }

  if (view === 'menu') {
    return (
      <>
        <CampaignMenu
          onSelect={handleSelectCampaign}
          onCreate={() => setView('wizard')}
          onSettings={() => setSettingsOpen(true)}
        />
        {settingsOpen && (
          <SettingsPanel size={uiSize} onSizeChange={handleSizeChange} model={model} onModelChange={handleModelChange} tokenUsage={tokenUsage} authUser={authUser} onAuthUserUpdate={(patch) => setAuthUser(prev => prev ? { ...prev, ...patch } : prev)} onLogout={handleLogout} onClose={() => setSettingsOpen(false)} />
        )}
      </>
    );
  }

  if (view === 'wizard') {
    return (
      <CreateWizard
        onCreate={handleCreate}
        onCancel={() => setView('menu')}
      />
    );
  }

  const paletteDisabled = waiting || pendingMove != null;
  const characterStats: Record<string, number> = {
    edge: character.edge, heart: character.heart, iron: character.iron,
    shadow: character.shadow, wits: character.wits, supply: character.supply,
  };

  return (
    <div className="app">
      <StatBar
        character={character}
        activeCombat={activeCombat}
        onMeterChange={handleMeterChange}
        onMomentumChange={handleMomentumChange}
        onJournal={() => setJournalOpen(true)}
        onSettings={() => setSettingsOpen(true)}
        onBackToMenu={handleBackToMenu}
        onReset={handleReset}
        tokenUsage={tokenUsage}
      />

      <div className="app-body">
        <div className="ic-panel">
          <ChatFeed messages={messages} streamingText={streaming} />
          <MovePalette
            character={characterStats}
            disabled={paletteDisabled}
            includeDelve={includeDelve}
            onRollMove={handlePaletteRollMove}
            onNarrateMove={handlePlayerMessage}
            rightButtons={campaignId ? (
              <>
                <button
                  className={`palette-action-btn${oracleOpen ? ' active' : ''}`}
                  onClick={() => setOracleOpen(!oracleOpen)}
                >
                  Oracle
                </button>
                <button
                  className={`palette-action-btn${progressOpen ? ' active' : ''}`}
                  onClick={() => setProgressOpen(!progressOpen)}
                >
                  Progress{pinnedTracks.length > 0 ? ` (${pinnedTracks.length})` : ''}
                </button>
                <button
                  className={`palette-action-btn${oocOpen ? ' active' : ''}`}
                  onClick={() => setOocOpen(!oocOpen)}
                >
                  OOC
                </button>
              </>
            ) : undefined}
          />
          <PlayerInput disabled={waiting || pendingMove != null} onSubmit={handlePlayerMessage} />
        </div>
      </div>

      {campaignId && (
        <div className="bottom-right">
          <div className={`ooc-wrapper${oocOpen ? '' : ' hidden'}`}>
            <OocPanel
              campaignId={campaignId}
              model={model}
              onUsage={(u) => setTokenUsage(prev => ({ input: prev.input + u.input, output: prev.output + u.output }))}
              onClose={() => setOocOpen(false)}
            />
          </div>

          {oracleOpen && (
            <div className="oracle-wrapper">
              <OraclePanel
                includeDelve={includeDelve}
                onClose={() => setOracleOpen(false)}
              />
            </div>
          )}

          {progressOpen && pinnedTracks.length > 0 && (
            <div className="pinned-stack">
              {pinnedTracks.map(t => (
                <PinnedTrackCard
                  key={t.id}
                  track={t}
                  campaignId={campaignId}
                  onUnpin={() => handleUnpin(t.id)}
                  onUpdate={(p) => handlePinnedTrackUpdate(t.id, p)}
                />
              ))}
            </div>
          )}

          {progressOpen && pinnedTracks.length === 0 && (
            <div className="pinned-empty">No tracks pinned. Pin from Journal.</div>
          )}
        </div>
      )}

      {pendingMove && (
        <DiceOverlay
          move={pendingMove}
          forwardBonus={0}
          momentum={character.momentum}
          momentumMax={character.momentumMax}
          onRoll={(result) => handleRoll(pendingMove, result as RollResult & { actionDie: number; challengeDice: [number, number] })}
          onBurnMomentum={() => handleMomentumChange(2)}
          onCancel={() => { setPendingMove(null); setWaiting(false); }}
        />
      )}

      <ProgressToast key={toastKey} message={toastMessage} />

      {journalOpen && campaignId && (
        <Journal
          campaignId={campaignId}
          pinnedIds={pinnedTracks.map(t => t.id)}
          onPin={handlePin}
          onUnpin={handleUnpin}
          onClose={() => setJournalOpen(false)}
        />
      )}

      {settingsOpen && (
        <SettingsPanel size={uiSize} onSizeChange={handleSizeChange} model={model} onModelChange={handleModelChange} tokenUsage={tokenUsage} campaignId={campaignId} authUser={authUser} onAuthUserUpdate={(patch) => setAuthUser(prev => prev ? { ...prev, ...patch } : prev)} onLogout={handleLogout} onClose={() => setSettingsOpen(false)} />
      )}
    </div>
  );
}
