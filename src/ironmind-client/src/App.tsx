import { useState, useEffect, useCallback, useRef } from 'react';
import { useTextBuffer } from './hooks/useTextBuffer';
import type {
  ChatMessage, CharacterState, MoveRequiredResponse,
  ProgressTrack, CreateCampaignRequest,
  StateDiffEvent, ChronicleStartData,
} from './types/game';
import {
  fetchState, sendMessage, sendRoll,
  createCampaign, patchCharacter, patchLocation, setProgress, tickProgress, fetchJournal, truncateMessages, createProgressTrack,
  deleteProgressTrack, rollOracle, askOracle, patchJournal, completeProgress, rollDenizenMatrix,
  type StreamCallbacks, type JournalTrack,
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
import { ResetPasswordPage } from './components/ResetPasswordPage';
import { SettingsPanel, loadUiSize, applyUiSize, loadModel, saveModel, type UiSize } from './components/SettingsPanel';
import { Journal } from './components/Journal';
import { OocPanel } from './components/OocPanel';
import { StatusPanel } from './components/StatusPanel';
import { OraclePanel } from './components/OraclePanel';
import { GameMap } from './components/GameMap';
import { AdminPanel } from './components/AdminPanel';
import { PublishModal } from './components/PublishModal';
import { CombatPanel } from './components/CombatPanel';
import { ShowcasePage } from './components/ShowcasePage';
import { ChroniclePage } from './components/ChroniclePage';
import { parseSlashCommand } from './services/slashCommands';
import { fetchChronicle } from './services/showcase';
import './App.css';

type View = 'login' | 'signup' | 'menu' | 'wizard' | 'playing' | 'admin' | 'showcase' | 'chronicle';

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
  failureProgress: 0,
};

const FAILURE_XP: Record<string, number> = { strong_hit: 3, weak_hit: 2, miss: 1 };

const RANK_ORDER = ['troublesome', 'dangerous', 'formidable', 'extreme', 'epic'];

function LocateObjectiveModal({ activeDelve, campaignId, onComplete, onCancel, onRollSubmit }: {
  activeDelve: ProgressTrack;
  campaignId: string;
  onComplete: () => void;
  onCancel: () => void;
  onRollSubmit: (rollResult: { actionDie: number; challengeDice: [number, number]; statValue: number; bonus: number; outcome: 'strong_hit' | 'weak_hit' | 'miss'; isMatch: boolean }, notes: string[]) => void;
}) {
  const [c1, setC1] = useState<number | null>(null);
  const [c2, setC2] = useState<number | null>(null);
  const progressScore = Math.floor(activeDelve.progress / 4);

  const roll = () => {
    setC1(Math.ceil(Math.random() * 10));
    setC2(Math.ceil(Math.random() * 10));
  };

  const outcome = c1 != null && c2 != null
    ? (progressScore > c1 && progressScore > c2 ? 'strong_hit'
      : progressScore > c1 || progressScore > c2 ? 'weak_hit'
      : 'miss')
    : null;

  const isMatch = c1 != null && c2 != null && c1 === c2;

  const makeRollResult = (o: 'strong_hit' | 'weak_hit' | 'miss') => ({
    actionDie: 0,
    challengeDice: [c1!, c2!] as [number, number],
    statValue: progressScore,
    bonus: 0,
    outcome: o,
    isMatch,
  });

  const handleStrongHit = async () => {
    if (activeDelve.id) await completeProgress(campaignId, activeDelve.id, 'strong_hit');
    onRollSubmit(makeRollResult('strong_hit'), []);
    onComplete();
  };

  const handleWeakHit = async () => {
    if (activeDelve.id) await completeProgress(campaignId, activeDelve.id, 'weak_hit');
    onRollSubmit(makeRollResult('weak_hit'), []);
    onComplete();
  };

  const handleMiss = async () => {
    if (activeDelve.id) {
      const currentIdx = RANK_ORDER.indexOf(activeDelve.rank);
      const newRank = currentIdx < RANK_ORDER.length - 1 ? RANK_ORDER[currentIdx + 1] : activeDelve.rank;
      await setProgress(campaignId, activeDelve.id, 4, newRank);
    }
    onRollSubmit(makeRollResult('miss'), []);
    onCancel();
  };

  return (
    <div className="dice-overlay" onClick={onCancel}>
      <div className="dice-panel" onClick={e => e.stopPropagation()}>
        <button className="dice-close" onClick={onCancel}>✕</button>
        <div className="dice-title">
          <span className="dice-move-name">Locate Your Objective</span>
          <p className="dice-trigger">{activeDelve.name}</p>
        </div>
        <div className="dice-stat-badge">
          <span className="dice-stat-label">Progress</span>
          <span className="dice-stat-value">{progressScore}</span>
        </div>
        <div className="dice-area">
          {c1 != null && c2 != null ? (
            <>
              <div className="dice-challenge-row">
                <div className="die score-die">
                  <span className="die-label">Progress</span>
                  <span className="die-value">{progressScore}</span>
                </div>
                <span className="dice-vs">vs</span>
                <div className={`die challenge-die${progressScore > c1 ? ' beaten' : ' beats'}`}>
                  <span className="die-value">{c1}</span>
                </div>
                <div className={`die challenge-die${progressScore > c2 ? ' beaten' : ' beats'}`}>
                  <span className="die-value">{c2}</span>
                </div>
              </div>
              {outcome && (
                <div className={`dice-outcome dice-outcome--${outcome}`}>
                  {outcome === 'strong_hit' ? 'Strong Hit' : outcome === 'weak_hit' ? 'Weak Hit' : 'Miss'}
                  {isMatch && <span className="dice-match">Match!</span>}
                </div>
              )}
              <p className="fulfill-xp-info">
                {outcome === 'strong_hit' && 'You locate your objective and the site is cleared. Choose: +1 momentum, or make another move with +1.'}
                {outcome === 'weak_hit' && 'You locate your objective, but a complication or danger stands in your way.'}
                {outcome === 'miss' && 'Your objective falls out of reach. Clear all but one progress and raise the rank by one.'}
              </p>
            </>
          ) : (
            <p className="dice-prompt">Roll the challenge dice against your delve progress.</p>
          )}
        </div>
        <div className="dice-actions">
          {c1 != null ? (
            <>
              <button className="dice-btn dice-btn--roll" onClick={roll}>Re-Roll</button>
              {outcome === 'strong_hit' && (
                <button className="dice-btn dice-btn--submit" onClick={handleStrongHit}>
                  Complete Site
                </button>
              )}
              {outcome === 'weak_hit' && (
                <button className="dice-btn dice-btn--submit" onClick={handleWeakHit}>
                  Complete Site
                </button>
              )}
              {outcome === 'miss' && (
                <button className="dice-btn dice-btn--burn" onClick={handleMiss}>
                  Clear Progress
                </button>
              )}
            </>
          ) : (
            <button className="dice-btn dice-btn--roll" onClick={roll}>Roll Progress</button>
          )}
        </div>
      </div>
    </div>
  );
}

function LearnFromFailuresModal({ failureProgress, onComplete, onCancel }: {
  failureProgress: number;
  onComplete: (xp: number) => void;
  onCancel: () => void;
}) {
  const [c1, setC1] = useState<number | null>(null);
  const [c2, setC2] = useState<number | null>(null);
  const progressScore = Math.floor(failureProgress / 4);

  const roll = () => {
    setC1(Math.ceil(Math.random() * 10));
    setC2(Math.ceil(Math.random() * 10));
  };

  const outcome = c1 != null && c2 != null
    ? (progressScore > c1 && progressScore > c2 ? 'strong_hit'
      : progressScore > c1 || progressScore > c2 ? 'weak_hit'
      : 'miss')
    : null;

  const isMatch = c1 != null && c2 != null && c1 === c2;
  const xp = outcome ? FAILURE_XP[outcome] : 0;

  return (
    <div className="dice-overlay" onClick={onCancel}>
      <div className="dice-panel" onClick={e => e.stopPropagation()}>
        <button className="dice-close" onClick={onCancel}>✕</button>
        <div className="dice-title">
          <span className="dice-move-name">Learn from Your Failures</span>
          <p className="dice-trigger">Reflect on your hardships and missteps.</p>
        </div>
        <div className="dice-stat-badge">
          <span className="dice-stat-label">Failures</span>
          <span className="dice-stat-value">{progressScore}</span>
        </div>
        <div className="dice-area">
          {c1 != null && c2 != null ? (
            <>
              <div className="dice-challenge-row">
                <div className="die score-die">
                  <span className="die-label">Progress</span>
                  <span className="die-value">{progressScore}</span>
                </div>
                <span className="dice-vs">vs</span>
                <div className={`die challenge-die${progressScore > c1 ? ' beaten' : ' beats'}`}>
                  <span className="die-value">{c1}</span>
                </div>
                <div className={`die challenge-die${progressScore > c2 ? ' beaten' : ' beats'}`}>
                  <span className="die-value">{c2}</span>
                </div>
              </div>
              {outcome && (
                <div className={`dice-outcome dice-outcome--${outcome}`}>
                  {outcome === 'strong_hit' ? 'Strong Hit' : outcome === 'weak_hit' ? 'Weak Hit' : 'Miss'}
                  {isMatch && <span className="dice-match">Match!</span>}
                </div>
              )}
              <p className="fulfill-xp-info">
                {outcome === 'strong_hit' && `You commit to a dramatic change. Take ${xp} experience.`}
                {outcome === 'weak_hit' && `You learn from your mistakes. Take ${xp} experience.`}
                {outcome === 'miss' && `You've learned the wrong lessons. Take ${xp} experience.`}
              </p>
            </>
          ) : (
            <p className="dice-prompt">Roll the challenge dice against your failure progress.</p>
          )}
        </div>
        <div className="dice-actions">
          {c1 != null ? (
            <>
              <button className="dice-btn dice-btn--roll" onClick={roll}>Re-Roll</button>
              {outcome && (
                <button className="dice-btn dice-btn--submit" onClick={() => onComplete(xp)}>
                  Clear Failures (+{xp} XP)
                </button>
              )}
            </>
          ) : (
            <button className="dice-btn dice-btn--roll" onClick={roll}>Roll Progress</button>
          )}
        </div>
      </div>
    </div>
  );
}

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
      <span className="pinned-card-name" title={track.name}>{track.name}</span>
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
    const openBelow = btn.top < window.innerHeight / 2;
    style.left = btn.right - width;
    if (openBelow) {
      style.top = btn.bottom + 8;
    } else {
      style.top = btn.top - 8;
      style.transform = 'translateY(-100%)';
    }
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
  const [chronicleStart, setChronicleStart] = useState<ChronicleStartData | null>(null);
  const [viewChronicleSlug, setViewChronicleSlug] = useState<string | null>(null);
  const chronicleSlugRef = useRef<string | null>(new URLSearchParams(window.location.search).get('chronicle'));
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [campaignName, setCampaignName] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [learnFailuresOpen, setLearnFailuresOpen] = useState(false);
  const [locateObjectiveOpen, setLocateObjectiveOpen] = useState(false);
  const [delveOracleChoice, setDelveOracleChoice] = useState<string | null>(null);
  const delveOracleCallbackRef = useRef<((result: string) => void) | null>(null);
  const [narratePrompt, setNarratePrompt] = useState<string | null>(null);
  const [narrateExtra, setNarrateExtra] = useState('');
  const [journalOpen, setJournalOpen] = useState(false);
  const [combatOpen, setCombatOpen] = useState(false);
  const [oocOpen, setOocOpen] = useState(false);
  const [oocFontSize, setOocFontSize] = useState(13);
  const [oocClearKey, setOocClearKey] = useState(0);
  const [progressOpen, setProgressOpen] = useState(false);
  const [oracleOpen, setOracleOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [uiSize, setUiSize] = useState<UiSize>(() => {
    const saved = loadUiSize();
    applyUiSize(saved);
    return saved;
  });
  const [model, setModel] = useState<string>(loadModel);
  const [exchangeCount, setExchangeCount] = useState(0);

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
  const [activeCombat, setActiveCombat] = useState<ProgressTrack[]>([]);
  const [playerHasInitiative, setPlayerHasInitiative] = useState<boolean | null>(null);
  const [useRiskZones, setUseRiskZones] = useState(false);
  const [activeVows, setActiveVows] = useState<ProgressTrack[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const textBuffer = useTextBuffer();
  const streaming = textBuffer.displayed;
  const [waiting, setWaiting] = useState(false);
  const [editText, setEditText] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<MoveRequiredResponse | null>(null);
  const [, setPriorMove] = useState<{ move: MoveRequiredResponse; init: RollInitData } | null>(null);
  const [rollInit, setRollInit] = useState<RollInitData | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastKey, setToastKey] = useState(0);
  const [pinnedTracks, setPinnedTracks] = useState<JournalTrack[]>([]);
  const [includeDelve, setIncludeDelve] = useState(false);
  const [activeJourney, setActiveJourney] = useState<ProgressTrack | null>(null);
  const [activeDelve, setActiveDelve] = useState<ProgressTrack | null>(null);
  const [currentLocation, setCurrentLocation] = useState<string | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [mapJourneySidebar, setMapJourneySidebar] = useState(false);
  const [journeySuggestion, setJourneySuggestion] = useState<{ name: string; rank: string } | null>(null);
  const [siteSuggestion, setSiteSuggestion] = useState<{ name: string; theme: string; domain: string; rank: string } | null>(null);
  const [combatPos, setCombatPos] = useState<{ x: number; y: number } | null>(null);
  const [progressPos, setProgressPos] = useState<{ x: number; y: number } | null>(null);
  const [oraclePos, setOraclePos] = useState<{ x: number; y: number } | null>(null);
  const [oocPos, setOocPos] = useState<{ x: number; y: number } | null>(null);
  const [statusOpen, setStatusOpen] = useState(false);
  const [statusPos, setStatusPos] = useState<{ x: number; y: number } | null>(null);
  const combatBtnRef = useRef<HTMLButtonElement>(null);
  const progressBtnRef = useRef<HTMLButtonElement>(null);
  const oracleBtnRef = useRef<HTMLButtonElement>(null);
  const oocBtnRef = useRef<HTMLButtonElement>(null);
  const statusBtnRef = useRef<HTMLButtonElement>(null);

  function enterAfterAuth() {
    const path = window.location.pathname;

    if (path === '/showcase') {
      setView('showcase');
      return;
    }

    const chronicleMatch = path.match(/^\/chronicle\/(.+)$/);
    if (chronicleMatch) {
      setViewChronicleSlug(decodeURIComponent(chronicleMatch[1]));
      setView('chronicle');
      return;
    }

    const slug = chronicleSlugRef.current;
    if (slug) {
      chronicleSlugRef.current = null;
      window.history.replaceState({}, '', '/');
      fetchChronicle(slug).then(detail => {
        if (detail) {
          setChronicleStart({
            slug: detail.slug,
            title: detail.title,
            characterName: detail.characterName,
            characterDescription: detail.characterDescription,
            characterInventory: detail.characterInventory,
            worldTruths: detail.worldTruths,
            startingVow: detail.activeVows.length > 0
              ? { name: detail.activeVows[0].name, rank: detail.activeVows[0].rank }
              : null,
            assets: detail.assets ?? [],
            bonds: detail.bonds ?? [],
            includeDelve: detail.includeDelve ?? false,
            narrativePerspective: detail.narrativePerspective ?? 'second',
            stats: {
              edge: detail.edge ?? 1, heart: detail.heart ?? 1,
              iron: detail.iron ?? 1, shadow: detail.shadow ?? 1, wits: detail.wits ?? 1,
            },
            mapLabels: (() => { try { return JSON.parse(detail.mapLabelsJson ?? '[]'); } catch { return []; } })(),
            mapStartingLabelId: detail.mapStartingLabelId ?? null,
          });
          setView('wizard');
        } else {
          setView('menu');
        }
      }).catch(() => setView('menu'));
    } else {
      setView('menu');
    }
  }

  useEffect(() => {
    refreshTokens()
      .then(auth => {
        if (auth) {
          setAuthUser(auth.user);
          enterAfterAuth();
        }
      })
      .catch(() => {})
      .finally(() => setAuthLoading(false));
  }, []);

  function handleAuth(auth: AuthResponse) {
    setAuthUser(auth.user);
    enterAfterAuth();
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
      setActiveCombat(state.activeCombat ?? []);
      setActiveJourney(state.activeJourney);
      setActiveDelve(state.activeDelve);
      setActiveVows(state.activeVows ?? []);
      setCurrentLocation(state.currentLocation);
      setIncludeDelve(state.includeDelve ?? false);
      setExchangeCount(state.exchangeCount ?? 0);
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
    setActiveCombat([]);
    setActiveVows([]);
    setPinnedTracks([]);
    setCharacter(DEFAULT_CHARACTER);
    setExchangeCount(0);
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
    setChronicleStart(null);
    handleSelectCampaign(id, req.campaignName);
  }

  const finalizeAssistantMessage = (content: string) => {
    textBuffer.flush();
    textBuffer.reset();
    const prose = content.replace(/\n?```json[\s\S]*?```\s*/g, '').trim();
    if (!prose) return;
    setMessages(prev => [...prev, { id: makeId(), role: 'assistant', content: prose }]);
  };

  const addSystemMessage = useCallback((content: string) => {
    setMessages(prev => [...prev, { id: makeId(), role: 'system' as const, content }]);
  }, []);

  const handleSlashCommand = useCallback(async (text: string) => {
    if (!campaignId) return;
    const action = parseSlashCommand(text);
    if (!action) return;

    if (action.type === 'combat_add') {
      for (const foe of action.foes) {
        await createProgressTrack(campaignId, { type: 'combat', name: foe.name, rank: foe.rank });
      }
      const label = action.foes.length === 1
        ? `${action.foes[0].name} (${action.foes[0].rank})`
        : action.foes.map(f => f.name).join(', ') + ` (${action.foes[0].rank})`;
      addSystemMessage(`Combat started: ${label}`);
      fetchState(campaignId).then(s => setActiveCombat(s.activeCombat));
    } else if (action.type === 'combat_end') {
      for (const foe of activeCombat) {
        if (foe.id) await deleteProgressTrack(campaignId, foe.id);
      }
      setActiveCombat([]);
      addSystemMessage('Combat ended.');
    } else if (action.type === 'oracle') {
      try {
        const result = await rollOracle(action.tableId);
        addSystemMessage(`${result.tableName} (${result.roll}): ${result.result}`);
      } catch {
        addSystemMessage(`Unknown oracle table: ${action.tableId}`);
      }
    } else if (action.type === 'ask') {
      try {
        const result = await askOracle(action.likelihood);
        addSystemMessage(`Ask the Oracle (${result.likelihood}, ${result.roll}): ${result.answer ? 'Yes' : 'No'}`);
      } catch {
        addSystemMessage('Failed to ask the oracle.');
      }
    } else {
      addSystemMessage(`Unknown command: ${action.raw}`);
    }
  }, [campaignId, activeCombat, addSystemMessage]);

  const handlePlayerMessage = useCallback(async (text: string) => {
    if (!campaignId) return;

    if (text.startsWith('/')) {
      await handleSlashCommand(text);
      return;
    }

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
        setActiveCombat(state.activeCombat ?? []);
        setActiveJourney(state.activeJourney);
        setActiveDelve(state.activeDelve);
        setActiveVows(state.activeVows ?? []);
        if (state.currentLocation) setCurrentLocation(state.currentLocation);
        if (state.progressToast) {
          setToastMessage(state.progressToast);
          setToastKey(k => k + 1);
        }
      },
      onUsage: () => {},
      onModelDowngrade: () => { setToastMessage('Opus balance empty — using Sonnet'); setToastKey(k => k + 1); },
      onSpendWarning: (w) => { setToastMessage(w); setToastKey(k => k + 1); },
      onJournalUpdated: () => { setToastMessage('Context memory updated'); setToastKey(k => k + 1); },
      onDone: () => { finalizeAssistantMessage(acc); setWaiting(false); setExchangeCount(c => c + 1); },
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
    setPendingMove(null); setRollInit(null); setPriorMove(null);
    const { result: rollResult, commentary, notes } = submission;
    const rollLabel = `${move.moveName} — ${move.stat} (${rollResult.statValue})${rollResult.bonus > 0 ? ` + ${rollResult.bonus} fwd` : ''}`;
    const notesLine = notes.length > 0 ? `\n${notes.join('\n')}` : '';
    const userContent = commentary
      ? `[${rollLabel}]${notesLine}\n${commentary}`
      : `[${rollLabel}]${notesLine}`;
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

    const { result: rollResult, commentary, notes } = submission;
    const rollLabel = `${move.moveName} — ${move.stat} (${rollResult.statValue})${rollResult.bonus > 0 ? ` + ${rollResult.bonus} fwd` : ''}`;
    const notesLine = notes.length > 0 ? `\n${notes.join('\n')}` : '';
    const userContent = commentary
      ? `[${rollLabel}]${notesLine}\n${commentary}`
      : `[${rollLabel}]${notesLine}`;
    setMessages(prev => [...prev, {
      id: makeId(),
      role: 'user',
      content: userContent,
      rollResult,
    }]);

    const allContext = [...notes, ...(commentary ? [commentary] : [])].join('\n');
    const pendingContent = allContext
      ? `${move.pendingContent}\n\n${allContext}`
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
        isRarity: rollResult.isRarity,
        momentumBurned: submission.momentumBurned,
      }, {
        onText: (chunk) => {
          acc += chunk;
          const jsonStart = acc.indexOf('\n```json');
          textBuffer.push(jsonStart >= 0 ? acc.slice(0, jsonStart) : acc);
        },
        onState: (state: StateDiffEvent) => {
          setCharacter(state.character);
          setActiveCombat(state.activeCombat ?? []);
          setActiveJourney(state.activeJourney);
          setActiveVows(state.activeVows ?? []);
          if (state.currentLocation) setCurrentLocation(state.currentLocation);
          if (state.progressToast) {
            setToastMessage(state.progressToast);
            setToastKey(k => k + 1);
          }
        },
        onUsage: () => {},
        onModelDowngrade: () => { setToastMessage('Opus balance empty — using Sonnet'); setToastKey(k => k + 1); },
        onJournalUpdated: () => { setToastMessage('Context memory updated'); setToastKey(k => k + 1); },
        onFollowUpMove: (m) => { followUp = m; },
        onDone: () => { setExchangeCount(c => c + 1); resolve(); },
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
    if (move.id === 'undertake_a_journey') {
      setMapOpen(true);
      setMapJourneySidebar(true);
      return;
    }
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
    if (activeVows.some(v => v.name === suggestion.name)) return;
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

  const handleInlineSiteClick = useCallback((suggestion: { name: string; theme: string; domain: string; rank: string }) => {
    setSiteSuggestion(suggestion);
    setJournalOpen(true);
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

  const handleEditMessage = useCallback(async (text: string, messageIndex: number) => {
    if (!campaignId) return;
    const deleteCount = messages.length - messageIndex;
    const result = await truncateMessages(campaignId, deleteCount);
    if (!result.ok) {
      setToastMessage(result.error ?? 'Edit failed.');
      setToastKey(k => k + 1);
      return;
    }
    setMessages(prev => prev.slice(0, messageIndex));
    handlePlayerMessage(text);
  }, [campaignId, messages.length, handlePlayerMessage]);

  const handleRerollMessage = useCallback(async (messageIndex: number, rollResult: { actionDie: number; challengeDice: [number, number]; statValue: number; bonus: number; outcome: 'strong_hit' | 'weak_hit' | 'miss'; isMatch: boolean }) => {
    if (!campaignId) return;
    const msg = messages[messageIndex];
    if (!msg) return;
    const deleteCount = messages.length - messageIndex;
    const result = await truncateMessages(campaignId, deleteCount);
    if (!result.ok) {
      setToastMessage(result.error ?? 'Edit failed.');
      setToastKey(k => k + 1);
      return;
    }
    setMessages(prev => prev.slice(0, messageIndex));
    const moveMatch = msg.content.match(/^\[(.+?)\s*—/);
    const moveName = moveMatch?.[1]?.trim().toLowerCase();
    const move = moveName ? ALL_MOVES_BY_NAME.get(moveName) : null;
    if (move) {
      setPendingMove({
        moveId: move.id,
        moveName: move.name,
        trigger: move.trigger,
        stat: move.stat,
        statValue: rollResult.statValue,
        pendingContent: move.name,
      });
      setRollInit({
        adds: rollResult.bonus,
        actionDie: Math.ceil(Math.random() * 6),
        challenge1: Math.ceil(Math.random() * 10),
        challenge2: Math.ceil(Math.random() * 10),
      });
    }
  }, [campaignId, messages]);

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
    setActiveJourney(prev => prev?.id === trackId ? { ...prev, progress } : prev);
  }, []);

  const handleCreateJourney = useCallback((track: JournalTrack) => {
    if (!campaignId) return;
    setActiveJourney({ id: track.id, name: track.name, rank: track.rank, progress: track.progress });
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

  // Check for password reset URL params
  const urlParams = new URLSearchParams(window.location.search);
  const resetToken = urlParams.get('token');
  const resetEmail = urlParams.get('email');
  if (resetToken && resetEmail && window.location.pathname === '/reset-password') {
    return <ResetPasswordPage email={resetEmail} token={resetToken} onDone={() => {
      window.history.replaceState({}, '', '/');
      setView('login');
    }} />;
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
          onChronicles={() => setView('showcase')}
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
        onCancel={() => { setChronicleStart(null); setView('menu'); }}
        chronicle={chronicleStart ?? undefined}
      />
    );
  }

  if (view === 'admin') {
    if (!authUser?.isAdmin) { setView('menu'); return null; }
    return <AdminPanel onBack={() => setView('menu')} />;
  }

  if (view === 'showcase') {
    return <ShowcasePage
      currentUser={authUser}
      onOpenChronicle={(slug) => { setViewChronicleSlug(slug); setView('chronicle'); }}
      onBack={() => setView('menu')}
      onStartChronicle={(slug) => {
        chronicleSlugRef.current = slug;
        enterAfterAuth();
      }}
    />;
  }

  if (view === 'chronicle') {
    return <ChroniclePage
      slug={viewChronicleSlug!}
      onBack={() => setView('showcase')}
      onStartChronicle={(slug) => {
        chronicleSlugRef.current = slug;
        enterAfterAuth();
      }}
    />;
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
        onOracle={() => { setOracleOpen(!oracleOpen); setOraclePos(null); }}
        oracleOpen={oracleOpen}
        oracleBtnRef={oracleBtnRef}
        includeDelve={includeDelve}
        onLearnFailures={() => setLearnFailuresOpen(true)}
        onSettings={() => setSettingsOpen(true)}
        onBackToMenu={handleBackToMenu}
        exchangeCount={exchangeCount}
      />

      {activeDelve && campaignId && (
        <div className="site-bar">
          <span className="site-bar-name">{activeDelve.name}</span>
          <div className="site-bar-badges">
            {activeDelve.theme && <span className="site-bar-badge site-bar-badge--theme">{activeDelve.theme}</span>}
            {activeDelve.domain && <span className="site-bar-badge site-bar-badge--domain">{activeDelve.domain}</span>}
            {useRiskZones && (() => {
              const boxes = Math.floor(activeDelve.progress / 4);
              const zone = boxes <= 3 ? 'low' : boxes <= 7 ? 'medium' : 'high';
              const label = boxes <= 3 ? 'Low Risk' : boxes <= 7 ? 'Med Risk' : 'High Risk';
              return <span className={`site-bar-badge site-bar-badge--risk-${zone}`}>{label}</span>;
            })()}
          </div>
          <div className="site-bar-track">
            {Array.from({ length: 10 }, (_, i) => (
              <div
                key={i}
                className={`site-bar-box${i < Math.floor(activeDelve.progress / 4) ? ' filled' : ''}`}
              />
            ))}
            <span className="site-bar-progress">{Math.floor(activeDelve.progress / 4)}/10</span>
          </div>
          <div className="site-bar-actions">
            <button className="site-bar-btn site-bar-btn--mark" onClick={async () => {
              if (!activeDelve?.id || !campaignId) return;
              const res = await tickProgress(campaignId, activeDelve.id);
              setActiveDelve(prev => prev ? { ...prev, progress: res.progress } : prev);
            }}>Mark</button>
            <button className="site-bar-btn site-bar-btn--mark" onClick={() => {
              const move = ALL_MOVES_BY_NAME.get('delve the depths');
              if (move) {
                const statValue = move.stat === 'any' ? 2 : (character[move.stat as keyof CharacterState] as number ?? 2);
                handlePaletteRollMove(move, statValue);
              }
            }}>Delve</button>
            <button className="site-bar-btn site-bar-btn--locate" onClick={() => setLocateObjectiveOpen(true)}>Locate</button>
            <button className="site-bar-btn site-bar-btn--escape" onClick={() => {
              const move = ALL_MOVES_BY_NAME.get('escape the depths');
              if (move) {
                const statValue = move.stat === 'any' ? 2 : (character[move.stat as keyof CharacterState] as number ?? 2);
                handlePaletteRollMove(move, statValue);
              }
            }}>Escape</button>
            {activeDelve.denizenMatrix && activeDelve.denizenMatrix.length > 0 && activeDelve.id && (
              <button className="site-bar-btn site-bar-btn--denizen" onClick={async () => {
                try {
                  const res = await rollDenizenMatrix(campaignId, activeDelve.id!);
                  addSystemMessage(`Denizen encounter (${res.roll}): ${res.name} [${res.rarity}]`);
                } catch { /* ignore */ }
              }}>Denizen</button>
            )}
            <button
              className="site-bar-btn site-bar-btn--clear"
              onClick={async () => {
                if (activeDelve.id) await completeProgress(campaignId, activeDelve.id);
                setActiveDelve(null);
              }}
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <div className="app-body">
        <div className="ic-panel">
          <ChatFeed
            messages={messages}
            streamingText={streaming}
            onEditMessage={(text, index) => handleEditMessage(text, index)}
            onRerollMessage={handleRerollMessage}
            onMoveClick={handleInlineMoveClick}
            onVowClick={handleInlineVowClick}
            onJourneyClick={handleInlineJourneyClick}
            onSiteClick={handleInlineSiteClick}
            rollCard={pendingMove && rollInit && !waiting ? (
              <InlineRollCard
                move={pendingMove}
                init={rollInit}
                momentum={character.momentum}
                activeCombatCount={activeCombat?.length ?? 0}
                activeCombatNames={activeCombat?.map(f => ({ name: f.name, rank: f.rank })) ?? []}
                onSubmit={(submission) => handleRollSubmit(pendingMove, submission)}
                onSubmitOnly={(submission) => handleRollSubmitOnly(pendingMove, submission)}
                onBurnMomentum={() => handleMomentumChange(character.momentumReset)}
                onMomentumAdd={(delta) => {
                  setCharacter(prev => {
                    const newMom = Math.min(prev.momentumMax, prev.momentum + delta);
                    if (campaignId) patchCharacter(campaignId, { momentum: newMom });
                    return { ...prev, momentum: newMom };
                  });
                }}
                onSupplyAdd={(delta) => {
                  setCharacter(prev => {
                    const newSupply = Math.max(0, Math.min(5, prev.supply + delta));
                    if (campaignId) patchCharacter(campaignId, { supply: newSupply });
                    return { ...prev, supply: newSupply };
                  });
                }}
                onHealthAdd={(delta) => {
                  setCharacter(prev => {
                    const newHealth = Math.max(0, Math.min(5, prev.health + delta));
                    if (campaignId) patchCharacter(campaignId, { health: newHealth });
                    return { ...prev, health: newHealth };
                  });
                }}
                onSpiritAdd={(delta) => {
                  setCharacter(prev => {
                    const newSpirit = Math.max(0, Math.min(5, prev.spirit + delta));
                    if (campaignId) patchCharacter(campaignId, { spirit: newSpirit });
                    return { ...prev, spirit: newSpirit };
                  });
                }}
                onOpenCombat={() => setCombatOpen(true)}
                onRevealDanger={(onResult) => {
                  delveOracleCallbackRef.current = onResult;
                  setDelveOracleChoice('Reveal a Danger');
                }}
                onFindOpportunity={(onResult) => {
                  delveOracleCallbackRef.current = onResult;
                  setDelveOracleChoice('Find an Opportunity');
                }}
                onInitiativeChange={setPlayerHasInitiative}
                onFollowUp={(moveId, moveName, stat, _statValue) => {
                  const statMap: Record<string, number> = {
                    edge: character.edge, heart: character.heart, iron: character.iron,
                    shadow: character.shadow, wits: character.wits,
                    health: character.health, spirit: character.spirit, supply: character.supply,
                  };
                  setPendingMove({
                    moveId, moveName,
                    trigger: '',
                    stat,
                    statValue: statMap[stat] ?? 2,
                    pendingContent: moveName,
                  });
                  setRollInit(null);
                }}
                onDismiss={() => {
                  setPendingMove(null);
                  setRollInit(null);
                }}
              />
            ) : undefined}
          />
          <MovePalette
            character={characterStats}
            disabled={paletteDisabled}
            includeDelve={includeDelve}
            onRollMove={handlePaletteRollMove}
            onNarrateMove={(moveName) => {
              if (moveName === 'Find an Opportunity' || moveName === 'Reveal a Danger') {
                setDelveOracleChoice(moveName);
              } else {
                setNarratePrompt(moveName);
                setNarrateExtra(moveName === 'Discover a Site' ? `${character.name} discovers a site.` : moveName);
              }
            }}
            onProgressMove={(move) => {
              if (move.id === 'end_the_fight' && activeCombat.length > 0) {
                const foe = activeCombat[0];
                const boxes = Math.floor(foe.progress / 4);
                handlePaletteRollMove(move, boxes);
              } else {
                handlePlayerMessage(move.name);
              }
            }}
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
                  ref={progressBtnRef}
                  className={`palette-action-btn${progressOpen ? ' active' : ''}`}
                  onClick={() => { setProgressOpen(!progressOpen); setProgressPos(null); }}
                >
                  Progress{pinnedTracks.length > 0 ? ` (${pinnedTracks.length})` : ''}
                </button>
                <button
                  ref={combatBtnRef}
                  className={`palette-action-btn${combatOpen ? ' active' : ''}${activeCombat?.length > 0 ? ' has-conditions' : ''}`}
                  onClick={() => setCombatOpen(!combatOpen)}
                >
                  Combat{activeCombat?.length > 0 ? ` (${activeCombat.length})` : ''}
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
              </>
            ) : undefined}
          />
          <PlayerInput disabled={inputDisabled} onSubmit={handlePlayerMessage} editText={editText} onEditConsumed={() => setEditText(null)} />
        </div>
      </div>

      {oocOpen && campaignId && (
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
            </>
          }
        >
          <OocPanel
            campaignId={campaignId}
            model={model}
            fontSize={oocFontSize}
            clearKey={oocClearKey}
            onUsage={() => setExchangeCount(c => c + 1)}
          />
        </DraggablePanel>
      )}

      {combatOpen && campaignId && (
        <DraggablePanel
          title="Combat"
          width={360}
          pos={combatPos}
          anchorRef={combatBtnRef}
          onMove={setCombatPos}
          onClose={() => setCombatOpen(false)}
          className="combat-draggable"
        >
          <CombatPanel
            campaignId={campaignId}
            combatants={activeCombat}
            playerHasInitiative={playerHasInitiative}
            onUpdate={() => {
              fetchState(campaignId).then(state => {
                setActiveCombat(state.activeCombat ?? []);
              });
            }}
            onRollMove={handlePaletteRollMove}
            onInitiativeToggle={setPlayerHasInitiative}
            onEndFight={(progress) => {
              const move = ALL_MOVES_BY_NAME.get('end the fight');
              if (move) {
                const boxes = Math.floor(progress / 4);
                handlePaletteRollMove(move, boxes);
              }
            }}
          />
        </DraggablePanel>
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
          includeDelve={includeDelve}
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
        <GameMap
          currentLocation={currentLocation}
          activeJourney={activeJourney}
          campaignId={campaignId}
          journeySuggestion={journeySuggestion}
          onClose={() => { setMapOpen(false); setJourneySuggestion(null); setMapJourneySidebar(false); }}
          initialSidebarOpen={mapJourneySidebar}
          onCreateJourney={handleCreateJourney}
          onClearJourney={handleClearJourney}
          onJourneySubmit={(rollResult, notes) => {
            const move = ALL_MOVES_BY_NAME.get('undertake a journey');
            if (!move || !campaignId) return;
            const submission = { result: { ...rollResult, actionDie: rollResult.actionDie, challengeDice: rollResult.challengeDice }, commentary: '', notes };
            handleRollSubmit({ ...move, moveId: move.id, moveName: move.name, stat: 'wits', statValue: rollResult.statValue, trigger: move.trigger, pendingContent: move.name }, submission);
            const ptpNote = notes.find(n => n.startsWith('Pay the Price:'));
            if (ptpNote) {
              const statMap: Record<string, number> = { iron: character.iron, heart: character.heart };
              if (/\bharmful\b/i.test(ptpNote)) {
                setPendingMove({ moveId: 'endure_harm', moveName: 'Endure Harm', trigger: '', stat: 'iron', statValue: statMap.iron ?? 2, pendingContent: 'Endure Harm' });
                setRollInit(null);
              } else if (/\bstressful\b/i.test(ptpNote)) {
                setPendingMove({ moveId: 'endure_stress', moveName: 'Endure Stress', trigger: '', stat: 'heart', statValue: statMap.heart ?? 2, pendingContent: 'Endure Stress' });
                setRollInit(null);
              }
            }
          }}
          onReachDestination={async (rollResult, notes) => {
            const move = ALL_MOVES_BY_NAME.get('reach your destination');
            if (!move || !campaignId) return;
            const submission = { result: { ...rollResult, actionDie: rollResult.actionDie, challengeDice: rollResult.challengeDice }, commentary: '', notes };
            handleRollSubmit({ ...move, moveId: move.id, moveName: move.name, stat: 'progress', statValue: rollResult.statValue, trigger: move.trigger, pendingContent: move.name }, submission);
            if (rollResult.outcome === 'miss' && activeJourney?.id) {
              const rankOrder = ['troublesome', 'dangerous', 'formidable', 'extreme', 'epic'];
              const currentIdx = rankOrder.indexOf(activeJourney.rank);
              const newRank = currentIdx < rankOrder.length - 1 ? rankOrder[currentIdx + 1] : activeJourney.rank;
              const res = await setProgress(campaignId, activeJourney.id, 4, newRank);
              setActiveJourney(prev => prev ? { ...prev, progress: res.progress, rank: res.rank ?? newRank } : prev);
            }
          }}
          witsValue={character.wits}
          characterName={character.name}
          momentum={character.momentum}
          momentumMax={character.momentumMax}
          onMomentumAdd={(delta) => {
            setCharacter(prev => {
              const newMom = Math.min(prev.momentumMax, prev.momentum + delta);
              if (campaignId) patchCharacter(campaignId, { momentum: newMom });
              return { ...prev, momentum: newMom };
            });
          }}
          onSupplyAdd={(delta) => {
            setCharacter(prev => {
              const newSupply = Math.max(0, Math.min(5, prev.supply + delta));
              if (campaignId) patchCharacter(campaignId, { supply: newSupply });
              return { ...prev, supply: newSupply };
            });
          }}
          onMarkProgress={async () => {
            if (!activeJourney?.id || !campaignId) return;
            const res = await tickProgress(campaignId, activeJourney.id);
            setActiveJourney(prev => prev ? { ...prev, progress: res.progress } : prev);
            setPinnedTracks(prev => prev.map(t => t.id === activeJourney.id ? { ...t, progress: res.progress } : t));
          }}
          onLocationChange={(location) => {
            if (!campaignId) return;
            setCurrentLocation(location);
            patchLocation(campaignId, location);
          }}
        />
      )}

      {journalOpen && campaignId && (
        <Journal
          campaignId={campaignId}
          pinnedIds={pinnedTracks.map(t => t.id)}
          onPin={handlePin}
          onUnpin={handleUnpin}
          onClose={() => { setJournalOpen(false); setSiteSuggestion(null); }}
          includeDelve={includeDelve}
          siteSuggestion={siteSuggestion}
          onSiteRemoved={() => setActiveDelve(null)}
          onSiteUpdated={(progress, rank) => setActiveDelve(prev => prev ? { ...prev, progress, ...(rank ? { rank } : {}) } : prev)}
          onRiskZonesChange={setUseRiskZones}
          onSiteCreated={(track) => {
            setActiveDelve({ id: track.id, name: track.name, rank: track.rank, progress: track.progress, theme: track.theme, domain: track.domain });
            setSiteSuggestion(null);
          }}
        />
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
        <SettingsPanel size={uiSize} onSizeChange={handleSizeChange} model={model} onModelChange={handleModelChange} campaignId={campaignId} authUser={authUser} onAuthUserUpdate={(patch) => setAuthUser(prev => prev ? { ...prev, ...patch } : prev)} onLogout={handleLogout} onPublish={campaignId ? () => setPublishOpen(true) : undefined} onClearCampaign={() => { setMessages([]); setExchangeCount(0); }} onClose={() => setSettingsOpen(false)} />
      )}

      {publishOpen && campaignId && (
        <PublishModal campaignId={campaignId} onClose={() => setPublishOpen(false)} />
      )}

      {locateObjectiveOpen && activeDelve && campaignId && (
        <LocateObjectiveModal
          activeDelve={activeDelve}
          campaignId={campaignId}
          onComplete={() => {
            setActiveDelve(null);
            setLocateObjectiveOpen(false);
          }}
          onCancel={() => setLocateObjectiveOpen(false)}
          onRollSubmit={(rollResult, notes) => {
            const move = ALL_MOVES_BY_NAME.get('locate your objective');
            if (!move || !campaignId) return;
            const submission = { result: { ...rollResult, actionDie: rollResult.actionDie, challengeDice: rollResult.challengeDice }, commentary: '', notes };
            handleRollSubmit({ ...move, moveId: move.id, moveName: move.name, stat: 'progress', statValue: rollResult.statValue, trigger: move.trigger, pendingContent: move.name }, submission);
          }}
        />
      )}

      {narratePrompt && (
        <div className="dice-overlay" onClick={() => setNarratePrompt(null)}>
          <div className="dice-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 380 }}>
            <button className="dice-close" onClick={() => setNarratePrompt(null)}>✕</button>
            <div className="dice-title">
              <span className="dice-move-name">{narratePrompt}</span>
            </div>
            <textarea
              className="narrate-input"
              placeholder="Add context (optional)..."
              value={narrateExtra}
              onChange={e => setNarrateExtra(e.target.value)}
              rows={3}
              autoFocus
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  const msg = narrateExtra.trim() || narratePrompt;
                  handlePlayerMessage(msg);
                  setNarratePrompt(null);
                }
              }}
            />
            <div className="dice-actions" style={{ gap: 8 }}>
              <button className="dice-btn dice-btn--submit" onClick={() => {
                const msg = narrateExtra.trim()
                  ? `[${narratePrompt}] ${narrateExtra.trim()}`
                  : narratePrompt;
                handlePlayerMessage(msg);
                setNarratePrompt(null);
              }}>Send</button>
            </div>
          </div>
        </div>
      )}

      {delveOracleChoice && (
        <div className="dice-overlay" onClick={() => { setDelveOracleChoice(null); delveOracleCallbackRef.current = null; }}>
          <div className="dice-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 340 }}>
            <button className="dice-close" onClick={() => { setDelveOracleChoice(null); delveOracleCallbackRef.current = null; }}>✕</button>
            <div className="dice-title">
              <span className="dice-move-name">{delveOracleChoice}</span>
            </div>
            <div className="dice-actions" style={{ flexDirection: 'column', gap: 8 }}>
              <button className="dice-btn dice-btn--roll" onClick={async () => {
                const tableId = delveOracleChoice === 'Find an Opportunity' ? 'delve_find_opportunity' : 'delve_reveal_danger';
                try {
                  const result = await rollOracle(tableId);
                  let msg = `${delveOracleChoice} (${result.roll}): ${result.result}`;
                  if (tableId === 'delve_reveal_danger' && activeDelve) {
                    if (result.roll <= 30 && activeDelve.theme) {
                      try {
                        const chain = await rollOracle(`delve_theme_${activeDelve.theme.toLowerCase().replace(/ /g, '_')}_danger`);
                        msg += ` → ${activeDelve.theme} Danger (${chain.roll}): ${chain.result}`;
                      } catch { /* sub-table may not exist */ }
                    } else if (result.roll <= 45 && activeDelve.domain) {
                      try {
                        const chain = await rollOracle(`delve_domain_${activeDelve.domain.toLowerCase().replace(/ /g, '_')}_danger`);
                        msg += ` → ${activeDelve.domain} Danger (${chain.roll}): ${chain.result}`;
                      } catch { /* sub-table may not exist */ }
                    }
                  }
                  if (delveOracleCallbackRef.current) {
                    delveOracleCallbackRef.current(msg);
                    delveOracleCallbackRef.current = null;
                  } else {
                    addSystemMessage(msg);
                  }
                } catch {
                  addSystemMessage(`${delveOracleChoice}: Failed to roll.`);
                }
                setDelveOracleChoice(null);
              }}>Roll on Table</button>
              <button className="dice-btn dice-btn--submit" onClick={() => {
                if (delveOracleCallbackRef.current) {
                  delveOracleCallbackRef.current(`[${delveOracleChoice}] — let Claude narrate`);
                  delveOracleCallbackRef.current = null;
                } else {
                  handlePlayerMessage(`[${delveOracleChoice}] — narrate what ${character.name} encounters.`);
                }
                setDelveOracleChoice(null);
              }}>Let Claude Narrate</button>
            </div>
          </div>
        </div>
      )}

      {learnFailuresOpen && campaignId && (
        <LearnFromFailuresModal
          failureProgress={character.failureProgress}
          onComplete={(xp) => {
            setCharacter(prev => ({ ...prev, failureProgress: 0 }));
            patchCharacter(campaignId, { failureProgress: 0 });
            if (xp > 0) {
              fetchJournal(campaignId).then(j => {
                patchJournal(campaignId, { experienceEarned: j.experienceEarned + xp });
              });
            }
            setLearnFailuresOpen(false);
          }}
          onCancel={() => setLearnFailuresOpen(false)}
        />
      )}
    </div>
  );
}
