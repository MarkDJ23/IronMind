import { useState, useEffect, useCallback, useRef } from 'react';
import { useTextBuffer } from './hooks/useTextBuffer';
import type {
  ChatMessage, CharacterState, MoveRequiredResponse,
  ProgressTrack, CreateCampaignRequest,
  StateDiffEvent,
} from './types/game';
import {
  fetchState, sendMessage, sendRoll,
  createCampaign, patchCharacter, setProgress, tickProgress, fetchJournal, truncateMessages, createProgressTrack,
  type StreamCallbacks, type TokenUsage, type JournalTrack,
} from './services/api';
import { refreshTokens, logout as authLogout } from './services/auth';
import type { UserInfo, AuthResponse } from './services/auth';
import { StatBar } from './components/StatBar';
import { ChatFeed } from './components/ChatFeed';
import { PlayerInput } from './components/PlayerInput';
import { InlineRollCard, type RollSubmission } from './components/InlineRollCard';
import { RollSetupModal, type RollInitData } from './components/RollSetupModal';
import { ProgressToast } from './components/ProgressToast';
import { MovePalette, type PaletteMove, CATEGORIES, DELVE_CATEGORIES } from './components/MovePalette';

const ALL_MOVES_BY_NAME = new Map<string, PaletteMove>(
  [...CATEGORIES, ...DELVE_CATEGORIES].flatMap(c => c.moves).map(m => [m.name.toLowerCase(), m])
);
import { CampaignMenu } from './components/CampaignMenu';
import { CreateWizard, type WizardMapData } from './components/CreateWizard';
import { LoginPage } from './components/LoginPage';
import { SignupPage } from './components/SignupPage';
import { SettingsPanel, loadUiSize, applyUiSize, loadModel, saveModel, type UiSize } from './components/SettingsPanel';
import { Journal } from './components/Journal';
import { OocPanel } from './components/OocPanel';
import { StatusPanel } from './components/StatusPanel';
import { OraclePanel } from './components/OraclePanel';
import { IronlandsMap } from './components/IronlandsMap';
import { AdminPanel } from './components/AdminPanel';
import { PublishModal } from './components/PublishModal';
import { PopoutWindow } from './components/PopoutWindow';
import './App.css';

type View = 'login' | 'signup' | 'menu' | 'wizard' | 'playing' | 'admin';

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
  momentum: 2, momentumMax: 10, momentumReset: 2,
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
      <span className="pinned-card-name">{track.name}</span>
      <div className="pinned-card-row">
        <span className="pinned-card-meta">{track.rank}</span>
        <button className="pinned-card-unpin" onClick={onUnpin} title="Unpin">✕</button>
      </div>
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
  );
}

function DraggablePanel({ title, width = 280, pos, anchorRef, onMove, onClose, className, headerButtons, children }: {
  title: string;
  width?: number;
  pos: { x: number; y: number } | null;
  anchorRef: React.RefObject<HTMLButtonElement | null>;
  onMove: (p: { x: number; y: number }) => void;
  onClose: () => void;
  className?: string;
  headerButtons?: React.ReactNode;
  children: React.ReactNode;
}) {
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const style: React.CSSProperties = pos
    ? { left: pos.x, top: pos.y, width }
    : { width };

  if (!pos && anchorRef.current) {
    const btn = anchorRef.current.getBoundingClientRect();
    style.left = btn.right - width;
    style.top = btn.top - 8;
    style.transform = 'translateY(-100%)';
  }

  return (
    <div ref={panelRef} className={`draggable-panel${className ? ` ${className}` : ''}`} style={style}>
      <div
        className="draggable-panel-header"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          const panel = panelRef.current;
          if (!panel) return;
          const rect = panel.getBoundingClientRect();
          dragRef.current = { startX: e.clientX, startY: e.clientY, origX: rect.left, origY: rect.top };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          const d = dragRef.current;
          onMove({ x: d.origX + (e.clientX - d.startX), y: d.origY + (e.clientY - d.startY) });
        }}
        onPointerUp={(e) => {
          if (!dragRef.current) return;
          dragRef.current = null;
          try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {}
        }}
      >
        <span className="draggable-panel-title">{title}</span>
        <div className="draggable-panel-actions">
          {headerButtons}
          <button className="draggable-panel-close" onClick={onClose}>✕</button>
        </div>
      </div>
      <div className="draggable-panel-body">
        {children}
      </div>
    </div>
  );
}

export default function App() {
  const [view, setView] = useState<View>('login');
  const [authUser, setAuthUser] = useState<UserInfo | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [campaignName, setCampaignName] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [oocOpen, setOocOpen] = useState(false);
  const [oocPopped, setOocPopped] = useState(false);
  const [oocFontSize, setOocFontSize] = useState(13);
  const [oocClearKey, setOocClearKey] = useState(0);
  const [journalPopped, setJournalPopped] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);
  const [oracleOpen, setOracleOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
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

  const [gameLoading, setGameLoading] = useState(false);
  const [character, setCharacter] = useState<CharacterState>(DEFAULT_CHARACTER);
  const [activeCombat, setActiveCombat] = useState<ProgressTrack | null>(null);
  const [, setActiveVows] = useState<ProgressTrack[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const textBuffer = useTextBuffer();
  const streaming = textBuffer.displayed;
  const [waiting, setWaiting] = useState(false);
  const [editText, setEditText] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<MoveRequiredResponse | null>(null);
  const [rollInit, setRollInit] = useState<RollInitData | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastKey, setToastKey] = useState(0);
  const [pinnedTracks, setPinnedTracks] = useState<JournalTrack[]>([]);
  const [includeDelve, setIncludeDelve] = useState(false);
  const [activeJourney, setActiveJourney] = useState<ProgressTrack | null>(null);
  const [currentLocation, setCurrentLocation] = useState<string | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [journeySuggestion, setJourneySuggestion] = useState<{ name: string; rank: string } | null>(null);
  const [progressPos, setProgressPos] = useState<{ x: number; y: number } | null>(null);
  const [oraclePos, setOraclePos] = useState<{ x: number; y: number } | null>(null);
  const [oocPos, setOocPos] = useState<{ x: number; y: number } | null>(null);
  const [statusOpen, setStatusOpen] = useState(false);
  const [statusPos, setStatusPos] = useState<{ x: number; y: number } | null>(null);
  const progressBtnRef = useRef<HTMLButtonElement>(null);
  const oracleBtnRef = useRef<HTMLButtonElement>(null);
  const oocBtnRef = useRef<HTMLButtonElement>(null);
  const statusBtnRef = useRef<HTMLButtonElement>(null);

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
    setGameLoading(true);
    const statePromise = fetchState(campaignId).then(state => {
      setCharacter(state.character);
      setActiveCombat(state.activeCombat);
      setActiveJourney(state.activeJourney);
      setActiveVows(state.activeVows ?? []);
      setCurrentLocation(state.currentLocation);
      setIncludeDelve(state.includeDelve ?? false);
      if (state.messages?.length) {
        setMessages(state.messages.map(m => ({
          id: makeId(),
          role: m.role,
          content: m.role === 'assistant'
            ? m.content.replace(/\n?```json[\s\S]*?```\s*/g, '').trim()
            : m.content,
          rollResult: m.rollResult,
        })));
      }
    }).catch(() => {});
    const ids = getPinnedIds(campaignId);
    const journalPromise = ids.length > 0
      ? fetchJournal(campaignId).then(j => {
          setPinnedTracks(j.progressTracks.filter(t => ids.includes(t.id)));
        }).catch(() => {})
      : Promise.resolve();
    Promise.all([statePromise, journalPromise]).then(() => setGameLoading(false));
  }, [view, campaignId]);

  function handleSelectCampaign(id: string, name: string) {
    setCampaignId(id);
    setCampaignName(name);
    setMessages([]);
    textBuffer.reset();
    setWaiting(false);
    setPendingMove(null); setRollInit(null);
    setActiveCombat(null);
    setActiveVows([]);
    setPinnedTracks([]);
    setCharacter(DEFAULT_CHARACTER);
    setTokenUsage({ input: 0, output: 0 });
    setOocOpen(false);
    setProgressOpen(false);
    setView('playing');
  }

  async function handleCreate(req: CreateCampaignRequest, mapData: WizardMapData) {
    const id = await createCampaign(req);
    if (mapData.labels.length > 0) {
      localStorage.setItem(`ironmind-map-labels-${id}`, JSON.stringify(mapData.labels));
    }
    if (mapData.startingLabelId) {
      localStorage.setItem(`ironmind-map-player-${id}`, mapData.startingLabelId);
    }
    handleSelectCampaign(id, req.campaignName);
  }

  const finalizeAssistantMessage = (content: string) => {
    textBuffer.flush();
    textBuffer.reset();
    const prose = content.replace(/\n?```json[\s\S]*?```\s*/g, '').trim();
    if (!prose) return;
    setMessages(prev => [...prev, { id: makeId(), role: 'assistant', content: prose }]);
  };

  const handlePlayerMessage = useCallback(async (text: string) => {
    if (!campaignId) return;
    setPendingMove(null); setRollInit(null);
    setWaiting(true);
    setMessages(prev => [...prev, { id: makeId(), role: 'user', content: text }]);

    let acc = '';
    const streamCallbacks: StreamCallbacks = {
      onText: (chunk) => {
        acc += chunk;
        const jsonStart = acc.indexOf('\n```json');
        textBuffer.push(jsonStart >= 0 ? acc.slice(0, jsonStart) : acc);
      },
      onState: (state: StateDiffEvent) => {
        setCharacter(state.character);
        setActiveCombat(state.activeCombat);
        setActiveJourney(state.activeJourney);
        setActiveVows(state.activeVows ?? []);
        if (state.currentLocation) setCurrentLocation(state.currentLocation);
        if (state.progressToast) {
          setToastMessage(state.progressToast);
          setToastKey(k => k + 1);
        }
      },
      onUsage: (u) => setTokenUsage(prev => ({ input: prev.input + u.input, output: prev.output + u.output })),
      onModelDowngrade: () => { setToastMessage('Opus balance empty — using Sonnet'); setToastKey(k => k + 1); },
      onJournalUpdated: () => { setToastMessage('Context memory updated'); setToastKey(k => k + 1); },
      onDone: () => { finalizeAssistantMessage(acc); setWaiting(false); },
      onError: () => { finalizeAssistantMessage(acc || 'Connection error — is the API server running?'); setWaiting(false); },
    };

    const moveResponse = await sendMessage(campaignId, text, streamCallbacks, model);
    if (moveResponse) {
      const moveDef = ALL_MOVES_BY_NAME.get(moveResponse.moveName.toLowerCase());
      if (moveDef?.validStats && moveDef.validStats.length > 0) {
        const validStatNames = moveDef.validStats.map(vs => vs.stat);
        if (!validStatNames.includes(moveResponse.stat)) {
          moveResponse.stat = moveDef.stat;
          const statMap: Record<string, number> = {
            edge: character.edge, heart: character.heart, iron: character.iron,
            shadow: character.shadow, wits: character.wits,
            health: character.health, spirit: character.spirit, supply: character.supply,
          };
          moveResponse.statValue = statMap[moveDef.stat] ?? moveResponse.statValue;
        }
      }
      setPendingMove(moveResponse);
      setWaiting(false);
    }
  }, [campaignId, model]);

  const handleRollSubmitOnly = useCallback((
    move: MoveRequiredResponse,
    submission: RollSubmission
  ) => {
    setPendingMove(null); setRollInit(null);
    const { result: rollResult, commentary } = submission;
    const rollLabel = `${move.moveName} — ${move.stat} (${rollResult.statValue})${rollResult.bonus > 0 ? ` + ${rollResult.bonus} fwd` : ''}`;
    const userContent = commentary
      ? `[${rollLabel}]\n${commentary}`
      : `[${rollLabel}]`;
    setMessages(prev => [...prev, {
      id: makeId(),
      role: 'user',
      content: userContent,
      rollResult,
    }]);
  }, []);

  const handleRollSubmit = useCallback(async (
    move: MoveRequiredResponse,
    submission: RollSubmission
  ) => {
    if (!campaignId) return;
    setPendingMove(null); setRollInit(null);
    setWaiting(true);

    const { result: rollResult, commentary } = submission;
    const rollLabel = `${move.moveName} — ${move.stat} (${rollResult.statValue})${rollResult.bonus > 0 ? ` + ${rollResult.bonus} fwd` : ''}`;
    const userContent = commentary
      ? `[${rollLabel}]\n${commentary}`
      : `[${rollLabel}]`;
    setMessages(prev => [...prev, {
      id: makeId(),
      role: 'user',
      content: userContent,
      rollResult,
    }]);

    const pendingContent = commentary
      ? `${move.pendingContent}\n\nPlayer commentary: ${commentary}`
      : move.pendingContent;

    let acc = '';
    let followUp: MoveRequiredResponse | null = null;
    await new Promise<void>((resolve) => {
      sendRoll(campaignId, {
        pendingContent,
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
          textBuffer.push(jsonStart >= 0 ? acc.slice(0, jsonStart) : acc);
        },
        onState: (state: StateDiffEvent) => {
          setCharacter(state.character);
          setActiveCombat(state.activeCombat);
          setActiveJourney(state.activeJourney);
          setActiveVows(state.activeVows ?? []);
          if (state.currentLocation) setCurrentLocation(state.currentLocation);
          if (state.progressToast) {
            setToastMessage(state.progressToast);
            setToastKey(k => k + 1);
          }
        },
        onUsage: (u) => setTokenUsage(prev => ({ input: prev.input + u.input, output: prev.output + u.output })),
        onModelDowngrade: () => { setToastMessage('Opus balance empty — using Sonnet'); setToastKey(k => k + 1); },
        onJournalUpdated: () => { setToastMessage('Context memory updated'); setToastKey(k => k + 1); },
        onFollowUpMove: (m) => { followUp = m; },
        onDone: resolve,
        onError: () => resolve(),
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

  const handleInlineMoveClick = useCallback((move: PaletteMove, stat: string) => {
    const stats: Record<string, number> = {
      edge: character.edge, heart: character.heart, iron: character.iron,
      shadow: character.shadow, wits: character.wits, supply: character.supply,
    };
    const statValue = stat === 'any' ? 2 : (stats[stat] ?? 2);
    handlePaletteRollMove(move, statValue);
  }, [character, handlePaletteRollMove]);

  const handleInlineVowClick = useCallback(async (suggestion: { name: string; rank: string }) => {
    if (!campaignId) return;
    const track = await createProgressTrack(campaignId, { type: 'vow', name: suggestion.name, rank: suggestion.rank });
    setActiveVows(prev => [...prev, { id: track.id, name: track.name, rank: track.rank, progress: track.progress, type: 'vow' }]);
    setToastMessage(`Vow sworn: ${suggestion.name}`);
    setToastKey(k => k + 1);
    setPendingMove({
      moveId: 'swear_an_iron_vow',
      moveName: 'Swear an Iron Vow',
      trigger: 'When you swear upon iron to complete a quest, roll +heart.',
      stat: 'heart',
      statValue: character.heart,
      pendingContent: `Swear an Iron Vow: ${suggestion.name} (${suggestion.rank})`,
    });
  }, [campaignId, character.heart]);

  const handleInlineJourneyClick = useCallback((suggestion: { name: string; rank: string }) => {
    setJourneySuggestion(suggestion);
    setMapOpen(true);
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

  const handleEditMessage = useCallback((text: string, messageIndex: number) => {
    if (!campaignId) return;
    const deleteCount = messages.length - messageIndex;
    setMessages(prev => prev.slice(0, messageIndex));
    truncateMessages(campaignId, deleteCount);
    setEditText(text);
  }, [campaignId, messages.length]);

  const handleConditionsChange = useCallback((conditions: string[]) => {
    if (!campaignId) return;
    setCharacter(prev => ({ ...prev, conditions }));
    patchCharacter(campaignId, { conditions }).then(updated => {
      setCharacter(prev => ({
        ...prev,
        momentumMax: updated.momentumMax,
        momentumReset: updated.momentumReset,
        momentum: updated.momentum,
      }));
    });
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

  const handleCreateJourney = useCallback((track: JournalTrack) => {
    if (!campaignId) return;
    handlePin(track);
    setProgressOpen(true);
  }, [campaignId, handlePin]);

  const handleClearJourney = useCallback(() => {
    const journeyTracks = pinnedTracks.filter(t => t.type === 'journey');
    for (const t of journeyTracks) {
      handleUnpin(t.id);
    }
  }, [pinnedTracks, handleUnpin]);

  const handleBackToMenu = () => {
    setView('menu');
    setCampaignId(null);
    setCampaignName(null);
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
          isAdmin={authUser?.isAdmin ?? false}
          onAdmin={() => setView('admin')}
        />
        {settingsOpen && (
          <SettingsPanel size={uiSize} onSizeChange={handleSizeChange} model={model} onModelChange={handleModelChange} authUser={authUser} onAuthUserUpdate={(patch) => setAuthUser(prev => prev ? { ...prev, ...patch } : prev)} onLogout={handleLogout} onClose={() => setSettingsOpen(false)} />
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

  if (view === 'admin') {
    if (!authUser?.isAdmin) { setView('menu'); return null; }
    return <AdminPanel onBack={() => setView('menu')} />;
  }

  if (gameLoading) {
    return <div className="app app-loading"><p style={{ color: 'var(--text-muted)' }}>Loading campaign...</p></div>;
  }

  const paletteDisabled = waiting;
  const inputDisabled = waiting;
  const characterStats: Record<string, number> = {
    edge: character.edge, heart: character.heart, iron: character.iron,
    shadow: character.shadow, wits: character.wits, supply: character.supply,
  };

  return (
    <div className="app">
      <StatBar
        character={character}
        activeCombat={activeCombat}
        campaignName={campaignName}
        onMeterChange={handleMeterChange}
        onMomentumChange={handleMomentumChange}
        onSettings={() => setSettingsOpen(true)}
        onBackToMenu={handleBackToMenu}
        tokenUsage={tokenUsage}
      />

      <div className="app-body">
        <div className="ic-panel">
          <ChatFeed
            messages={messages}
            streamingText={streaming}
            onEditMessage={(text, index) => handleEditMessage(text, index)}
            onMoveClick={handleInlineMoveClick}
            onVowClick={handleInlineVowClick}
            onJourneyClick={handleInlineJourneyClick}
            rollCard={pendingMove && rollInit && !waiting ? (
              <InlineRollCard
                move={pendingMove}
                init={rollInit}
                momentum={character.momentum}
                onSubmit={(submission) => handleRollSubmit(pendingMove, submission)}
                onSubmitOnly={(submission) => handleRollSubmitOnly(pendingMove, submission)}
                onBurnMomentum={() => handleMomentumChange(character.momentumReset)}
                onDismiss={() => { setPendingMove(null); setRollInit(null); }}
              />
            ) : undefined}
          />
          <MovePalette
            character={characterStats}
            disabled={paletteDisabled}
            includeDelve={includeDelve}
            onRollMove={handlePaletteRollMove}
            onNarrateMove={handlePlayerMessage}
            onJournal={() => setJournalOpen(true)}
            rightButtons={campaignId ? (
              <>
                <button
                  className={`palette-action-btn${mapOpen ? ' active' : ''}`}
                  onClick={() => setMapOpen(!mapOpen)}
                >
                  Map
                </button>
                <button
                  ref={oracleBtnRef}
                  className={`palette-action-btn${oracleOpen ? ' active' : ''}`}
                  onClick={() => { setOracleOpen(!oracleOpen); setOraclePos(null); }}
                >
                  Oracle
                </button>
                <button
                  ref={progressBtnRef}
                  className={`palette-action-btn${progressOpen ? ' active' : ''}`}
                  onClick={() => { setProgressOpen(!progressOpen); setProgressPos(null); }}
                >
                  Progress{pinnedTracks.length > 0 ? ` (${pinnedTracks.length})` : ''}
                </button>
                <button
                  ref={statusBtnRef}
                  className={`palette-action-btn${statusOpen ? ' active' : ''}${character.conditions.length > 0 ? ' has-conditions' : ''}`}
                  onClick={() => { setStatusOpen(!statusOpen); setStatusPos(null); }}
                >
                  Status{character.conditions.length > 0 ? ` (${character.conditions.length})` : ''}
                </button>
                <button
                  ref={oocBtnRef}
                  className={`palette-action-btn${oocOpen ? ' active' : ''}`}
                  onClick={() => { setOocOpen(!oocOpen); setOocPos(null); }}
                >
                  OOC
                </button>
                <button
                  className={`palette-action-btn${publishOpen ? ' active' : ''}`}
                  onClick={() => setPublishOpen(!publishOpen)}
                >
                  Share
                </button>
              </>
            ) : undefined}
          />
          <PlayerInput disabled={inputDisabled} onSubmit={handlePlayerMessage} editText={editText} onEditConsumed={() => setEditText(null)} />
        </div>
      </div>

      {oocOpen && campaignId && !oocPopped && (
        <DraggablePanel
          title="OOC"
          width={340}
          pos={oocPos}
          anchorRef={oocBtnRef}
          onMove={setOocPos}
          onClose={() => setOocOpen(false)}
          className="ooc-draggable"
          headerButtons={
            <>
              <button className="draggable-panel-hdr-btn" onClick={() => setOocFontSize(s => Math.max(10, s - 1))} title="Decrease text size">−</button>
              <button className="draggable-panel-hdr-btn" onClick={() => setOocFontSize(s => Math.min(20, s + 1))} title="Increase text size">+</button>
              <button className="draggable-panel-hdr-btn" onClick={() => setOocClearKey(k => k + 1)} title="Clear chat">⌫</button>
              <button className="draggable-panel-hdr-btn" onClick={() => setOocPopped(true)} title="Pop out to window">⧉</button>
            </>
          }
        >
          <OocPanel
            campaignId={campaignId}
            model={model}
            fontSize={oocFontSize}
            clearKey={oocClearKey}
            onUsage={(u) => setTokenUsage(prev => ({ input: prev.input + u.input, output: prev.output + u.output }))}
          />
        </DraggablePanel>
      )}
      {oocOpen && campaignId && oocPopped && (
        <PopoutWindow title="OOC" width={400} height={500} onClose={() => { setOocPopped(false); setOocOpen(false); }}>
          <div className="popout-ooc">
            <div className="popout-toolbar">
              <button className="draggable-panel-hdr-btn" onClick={() => setOocFontSize(s => Math.max(10, s - 1))} title="Decrease text size">−</button>
              <button className="draggable-panel-hdr-btn" onClick={() => setOocFontSize(s => Math.min(20, s + 1))} title="Increase text size">+</button>
              <button className="draggable-panel-hdr-btn" onClick={() => setOocClearKey(k => k + 1)} title="Clear chat">⌫</button>
              <button className="draggable-panel-hdr-btn" onClick={() => setOocPopped(false)} title="Pop back in">⧉</button>
            </div>
            <OocPanel
              campaignId={campaignId}
              model={model}
              fontSize={oocFontSize}
              clearKey={oocClearKey}
              onUsage={(u) => setTokenUsage(prev => ({ input: prev.input + u.input, output: prev.output + u.output }))}
            />
          </div>
        </PopoutWindow>
      )}

      {oracleOpen && campaignId && (
        <DraggablePanel
          title="Oracle"
          width={320}
          pos={oraclePos}
          anchorRef={oracleBtnRef}
          onMove={setOraclePos}
          onClose={() => setOracleOpen(false)}
          className="oracle-draggable"
        >
          <OraclePanel
            includeDelve={includeDelve}
          />
        </DraggablePanel>
      )}

      {pendingMove && !rollInit && (
        <RollSetupModal
          move={pendingMove}
          character={character}
          validStats={ALL_MOVES_BY_NAME.get(pendingMove.moveName.toLowerCase())?.validStats}
          onRoll={(data) => {
            if (data.overrideStat && data.overrideStatValue !== undefined) {
              setPendingMove(prev => prev ? { ...prev, stat: data.overrideStat!, statValue: data.overrideStatValue! } : prev);
            }
            setRollInit(data);
          }}
          onCancel={() => { setPendingMove(null); setRollInit(null); }}
        />
      )}

      <ProgressToast key={toastKey} message={toastMessage} />

      {mapOpen && campaignId && (
        <IronlandsMap
          currentLocation={currentLocation}
          activeJourney={activeJourney}
          campaignId={campaignId}
          journeySuggestion={journeySuggestion}
          onClose={() => { setMapOpen(false); setJourneySuggestion(null); }}
          onCreateJourney={handleCreateJourney}
          onClearJourney={handleClearJourney}
        />
      )}

      {journalOpen && campaignId && !journalPopped && (
        <Journal
          campaignId={campaignId}
          pinnedIds={pinnedTracks.map(t => t.id)}
          onPin={handlePin}
          onUnpin={handleUnpin}
          onClose={() => setJournalOpen(false)}
          onPopout={() => setJournalPopped(true)}
        />
      )}
      {journalOpen && campaignId && journalPopped && (
        <PopoutWindow title="Journal" width={520} height={650} onClose={() => { setJournalPopped(false); setJournalOpen(false); }}>
          <div className="popout-journal">
            <Journal
              campaignId={campaignId}
              pinnedIds={pinnedTracks.map(t => t.id)}
              onPin={handlePin}
              onUnpin={handleUnpin}
              onClose={() => { setJournalPopped(false); setJournalOpen(false); }}
            />
          </div>
        </PopoutWindow>
      )}

      {progressOpen && campaignId && (
        <DraggablePanel
          title="Progress"
          pos={progressPos}
          anchorRef={progressBtnRef}
          onMove={setProgressPos}
          onClose={() => setProgressOpen(false)}
        >
          {pinnedTracks.length > 0 ? (
            pinnedTracks.map(t => (
              <PinnedTrackCard
                key={t.id}
                track={t}
                campaignId={campaignId}
                onUnpin={() => handleUnpin(t.id)}
                onUpdate={(p) => handlePinnedTrackUpdate(t.id, p)}
              />
            ))
          ) : (
            <div className="pinned-empty">No tracks pinned. Pin from Journal.</div>
          )}
        </DraggablePanel>
      )}

      {statusOpen && campaignId && (
        <DraggablePanel
          title="Status"
          width={300}
          pos={statusPos}
          anchorRef={statusBtnRef}
          onMove={setStatusPos}
          onClose={() => setStatusOpen(false)}
        >
          <StatusPanel
            character={character}
            onConditionsChange={handleConditionsChange}
          />
        </DraggablePanel>
      )}

      {settingsOpen && (
        <SettingsPanel size={uiSize} onSizeChange={handleSizeChange} model={model} onModelChange={handleModelChange} campaignId={campaignId} authUser={authUser} onAuthUserUpdate={(patch) => setAuthUser(prev => prev ? { ...prev, ...patch } : prev)} onLogout={handleLogout} onClose={() => setSettingsOpen(false)} />
      )}

      {publishOpen && campaignId && (
        <PublishModal campaignId={campaignId} onClose={() => setPublishOpen(false)} />
      )}
    </div>
  );
}
