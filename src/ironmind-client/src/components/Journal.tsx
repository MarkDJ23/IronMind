import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  fetchJournal, patchJournal,
  createProgressTrack, tickProgress, completeProgress, setProgress, deleteProgressTrack,
  createThreat, advanceThreat, resolveThreat, takeHiatus, setDenizenMatrix,
  type JournalData, type JournalTrack, type CharacterAsset, type BondEntry, type CompletedVow,
} from '../services/api';
import type { Threat, AdvanceThreatResult, ProgressTrack } from '../types/game';
import { ASSETS, ASSET_MAP, ASSET_CATEGORIES } from '../data/assets';
import './Journal.css';
import './DiceOverlay.css';

interface SiteSuggestion {
  name: string;
  theme: string;
  domain: string;
  rank: string;
}

interface Props {
  campaignId: string;
  pinnedIds: string[];
  onPin: (track: JournalTrack) => void;
  onUnpin: (trackId: string) => void;
  onClose: () => void;
  includeDelve?: boolean;
  onSiteCreated?: (track: JournalTrack & { theme?: string; domain?: string }) => void;
  onSiteRemoved?: () => void;
  onSiteUpdated?: (progress: number, rank?: string) => void;
  onRiskZonesChange?: (value: boolean) => void;
  siteSuggestion?: SiteSuggestion | null;
}

type Tab = 'character' | 'assets' | 'vows' | 'journeys' | 'bonds' | 'sites' | 'threats';

const DELVE_THEMES = ['ancient', 'corrupted', 'fortified', 'hallowed', 'haunted', 'infested', 'ravaged', 'wild'] as const;
const DELVE_DOMAINS = ['barrow', 'cavern', 'frozen cavern', 'icereach', 'mine', 'pass', 'ruin', 'sea cave', 'shadowfen', 'stronghold', 'tanglewood', 'underkeep'] as const;
const THREAT_CATEGORIES = [
  'Burgeoning Conflict', 'Cursed Site', 'Environmental Calamity',
  'Malignant Plague', 'Rampaging Creature', 'Ravaging Horde',
  'Scheming Leader', 'Power-Hungry Mystic', 'Zealous Cult',
] as const;

const RANKS = ['troublesome', 'dangerous', 'formidable', 'extreme', 'epic'] as const;

const TICKS_PER_MARK: Record<string, number> = {
  troublesome: 12,
  dangerous: 8,
  formidable: 4,
  extreme: 2,
  epic: 1,
};

const NEW_ASSET_COST = 3;
const UPGRADE_COST = 2;

const XP_STRONG: Record<string, number> = {
  troublesome: 1, dangerous: 2, formidable: 3, extreme: 4, epic: 5,
};
const XP_WEAK: Record<string, number> = {
  troublesome: 0, dangerous: 1, formidable: 2, extreme: 3, epic: 4,
};
const NEXT_RANK: Record<string, string | null> = {
  troublesome: 'dangerous', dangerous: 'formidable', formidable: 'extreme', extreme: 'epic', epic: null,
};

function ProgressBar({ progress, onProgressChange }: { progress: number; onProgressChange?: (p: number) => void }) {
  const boxes = Math.floor(progress / 4);
  const partialTicks = progress % 4;
  return (
    <div className="journal-progress">
      <div className="journal-progress-boxes">
        {Array.from({ length: 10 }, (_, i) => {
          const isFilled = i < boxes;
          const isPartial = i === boxes && partialTicks > 0;
          const handleClick = onProgressChange ? () => {
            onProgressChange(isFilled ? i * 4 : (i + 1) * 4);
          } : undefined;
          return (
            <div
              key={i}
              className={`journal-pbox${isFilled ? ' filled' : isPartial ? ' partial' : ''}${onProgressChange ? ' clickable' : ''}`}
              onClick={handleClick}
            >
              {isPartial && <span className="journal-pbox-ticks">{partialTicks}</span>}
            </div>
          );
        })}
      </div>
      <span className="journal-progress-label">{boxes}/10</span>
    </div>
  );
}

function FulfillRollModal({
  track, onComplete, onRecommit, onForsake, onCancel,
}: {
  track: JournalTrack;
  onComplete: (xp: number, outcome: string) => void;
  onRecommit: () => void;
  onForsake: () => void;
  onCancel: () => void;
}) {
  const [c1, setC1] = useState<number | null>(null);
  const [c2, setC2] = useState<number | null>(null);

  const progressScore = Math.floor(track.progress / 4);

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
  const xp = outcome === 'strong_hit' ? (XP_STRONG[track.rank] ?? 0)
    : outcome === 'weak_hit' ? (XP_WEAK[track.rank] ?? 0) : 0;
  const canRecommit = NEXT_RANK[track.rank] !== null || track.rank === 'epic';

  return (
    <div className="dice-overlay" onClick={onCancel}>
      <div className="dice-panel" onClick={e => e.stopPropagation()}>
        <button className="dice-close" onClick={onCancel}>✕</button>

        <div className="dice-title">
          <span className="dice-move-name">Fulfill Your Vow</span>
          <p className="dice-trigger">{track.name}</p>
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

              {outcome === 'strong_hit' && (
                <p className="fulfill-xp-info">Quest complete! Mark {xp} experience.</p>
              )}
              {outcome === 'weak_hit' && (
                <p className="fulfill-xp-info">
                  There is more to be done, or you realize the truth of your quest.
                  {xp > 0 ? ` Mark ${xp} experience.` : ''}
                </p>
              )}
              {outcome === 'miss' && (
                <p className="fulfill-xp-info">
                  Your quest is undone. Recommit or forsake your vow.
                </p>
              )}
            </>
          ) : (
            <p className="dice-prompt">Roll the challenge dice against your progress.</p>
          )}
        </div>

        <div className="dice-actions">
          {c1 != null ? (
            <>
              <button className="dice-btn dice-btn--roll" onClick={roll}>Re-Roll</button>
              {(outcome === 'strong_hit' || outcome === 'weak_hit') && (
                <button className="dice-btn dice-btn--submit" onClick={() => onComplete(xp, outcome!)}>
                  Complete Vow
                </button>
              )}
              {outcome === 'miss' && (
                <>
                  {canRecommit && (
                    <button className="dice-btn dice-btn--roll" onClick={onRecommit}>
                      Recommit
                    </button>
                  )}
                  <button className="dice-btn dice-btn--burn" onClick={onForsake}>
                    Forsake
                  </button>
                </>
              )}
            </>
          ) : (
            <button className="dice-btn dice-btn--roll" onClick={roll}>Roll Dice</button>
          )}
        </div>
      </div>
    </div>
  );
}

function TrackCard({
  track, campaignId, isPinned, onUpdate, onRemove, onTogglePin, onXpGain, onVowCompleted,
}: {
  track: JournalTrack;
  campaignId: string;
  isPinned: boolean;
  onUpdate: (id: string, progress: number, rank?: string) => void;
  onRemove: (id: string) => void;
  onTogglePin: (track: JournalTrack) => void;
  onXpGain: (xp: number) => void;
  onVowCompleted: (vow: CompletedVow) => void;
}) {
  const [fulfilling, setFulfilling] = useState(false);
  const ticks = TICKS_PER_MARK[track.rank] ?? 4;

  const handleTick = async () => {
    const res = await tickProgress(campaignId, track.id);
    onUpdate(track.id, res.progress);
  };

  const handleProgressChange = async (newProgress: number) => {
    const res = await setProgress(campaignId, track.id, newProgress);
    onUpdate(track.id, res.progress);
  };

  const handleFulfillComplete = async (xp: number, outcome: string) => {
    if (xp > 0) onXpGain(xp);
    await completeProgress(campaignId, track.id, outcome);
    onVowCompleted({ id: track.id, name: track.name, rank: track.rank, progress: track.progress, outcome });
    onRemove(track.id);
  };

  const handleRecommit = async () => {
    const nextRank = NEXT_RANK[track.rank];
    const newRank = nextRank ?? track.rank;
    const res = await setProgress(campaignId, track.id, 4, newRank);
    onUpdate(track.id, res.progress, res.rank);
    setFulfilling(false);
  };

  const handleForsake = async () => {
    await completeProgress(campaignId, track.id, 'forsaken');
    onVowCompleted({ id: track.id, name: track.name, rank: track.rank, progress: track.progress, outcome: 'forsaken' });
    onRemove(track.id);
  };

  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleDelete = async () => {
    await deleteProgressTrack(campaignId, track.id);
    onRemove(track.id);
  };

  return (
    <>
      <div className="journal-track">
        <div className="journal-track-header">
          <span className="journal-track-name">{track.name}</span>
          <button className="journal-track-delete" onClick={() => setConfirmDelete(true)} title="Delete">✕</button>
        </div>
        <span className="journal-track-meta">
          {track.type} · {track.rank} · +{ticks} ticks/mark
        </span>
        <ProgressBar progress={track.progress} onProgressChange={handleProgressChange} />
        <div className="journal-track-actions">
          <button className="journal-track-btn mark" onClick={handleTick}>
            Mark Progress
          </button>
          <button className="journal-track-btn pin" onClick={() => onTogglePin(track)}>
            {isPinned ? 'Unpin' : 'Pin'}
          </button>
          <button className="journal-track-btn complete" onClick={() => setFulfilling(true)}>
            Fulfill
          </button>
        </div>
      </div>
      {fulfilling && createPortal(
        <FulfillRollModal
          track={track}
          onComplete={handleFulfillComplete}
          onRecommit={handleRecommit}
          onForsake={handleForsake}
          onCancel={() => setFulfilling(false)}
        />,
        document.body
      )}
      {confirmDelete && createPortal(
        <div className="dice-overlay" onClick={() => setConfirmDelete(false)}>
          <div className="dice-panel" onClick={e => e.stopPropagation()}>
            <div className="dice-title">
              <span className="dice-move-name">Delete Vow</span>
            </div>
            <p className="fulfill-xp-info">
              Permanently delete <strong>{track.name}</strong>? This vow and all its progress will be lost.
            </p>
            <div className="dice-actions">
              <button className="dice-btn dice-btn--roll" onClick={() => setConfirmDelete(false)}>Cancel</button>
              <button className="dice-btn dice-btn--burn" onClick={handleDelete}>Delete</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

export function Journal({ campaignId, pinnedIds, onPin, onUnpin, onClose, includeDelve, onSiteCreated, onSiteRemoved, onSiteUpdated, onRiskZonesChange, siteSuggestion }: Props) {
  const [tab, setTab] = useState<Tab>(siteSuggestion ? 'sites' : 'character');
  const [data, setData] = useState<JournalData | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const handleDragStart = useCallback((e: React.MouseEvent) => {
    const panel = panelRef.current;
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    const current = pos ?? { x: rect.left, y: rect.top };
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: current.x, origY: current.y };

    const handleMove = (ev: MouseEvent) => {
      if (!dragRef.current) return;
      const dx = ev.clientX - dragRef.current.startX;
      const dy = ev.clientY - dragRef.current.startY;
      setPos({ x: dragRef.current.origX + dx, y: dragRef.current.origY + dy });
    };
    const handleUp = () => {
      dragRef.current = null;
      document.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseup', handleUp);
    };
    document.addEventListener('mousemove', handleMove);
    document.addEventListener('mouseup', handleUp);
  }, [pos]);
  const [description, setDescription] = useState('');
  const [inventory, setInventory] = useState('');
  const [notes, setNotes] = useState('');
  const [assets, setAssets] = useState<CharacterAsset[]>([]);
  const [xpEarned, setXpEarned] = useState(0);
  const [xpSpent, setXpSpent] = useState(0);
  const [bonds, setBonds] = useState<BondEntry[]>([]);
  const [newBondName, setNewBondName] = useState('');
  const [showAssetPicker, setShowAssetPicker] = useState(false);
  const [expandedAsset, setExpandedAsset] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [completedVows, setCompletedVows] = useState<CompletedVow[]>([]);
  const [deleteHistoryTarget, setDeleteHistoryTarget] = useState<CompletedVow | null>(null);
  const [newName, setNewName] = useState('');
  const [newRank, setNewRank] = useState('dangerous');
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Site creation state
  const [showSiteCreate, setShowSiteCreate] = useState(false);
  const [siteName, setSiteName] = useState('');
  const [siteTheme, setSiteTheme] = useState<string>(DELVE_THEMES[0]);
  const [siteDomain, setSiteDomain] = useState<string>(DELVE_DOMAINS[0]);
  const [siteRank, setSiteRank] = useState('dangerous');
  const DENIZEN_LABELS = [
    'Very Common (01-27)', 'Common (28-41)', 'Common (42-55)', 'Common (56-69)',
    'Uncommon (70-75)', 'Uncommon (76-81)', 'Uncommon (82-87)', 'Uncommon (88-93)',
    'Rare (94-95)', 'Rare (96-97)', 'Rare (98-99)', 'Unforeseen (00)',
  ];
  const [siteDenizens, setSiteDenizens] = useState<string[]>(Array(12).fill(''));
  const [siteRiskZones, setSiteRiskZones] = useState(false);

  // Threats state
  const [threats, setThreats] = useState<Threat[]>([]);
  const [showThreatCreate, setShowThreatCreate] = useState(false);
  const [threatName, setThreatName] = useState('');
  const [threatCategory, setThreatCategory] = useState<string>(THREAT_CATEGORIES[0]);
  const [advanceResults, setAdvanceResults] = useState<Record<string, AdvanceThreatResult>>({});
  const [hiatusConfirm, setHiatusConfirm] = useState(false);

  // Essence roll state
  const [essenceRoll, setEssenceRoll] = useState<{ actionDie: number; wits: number } | null>(null);

  const xpAvailable = xpEarned - xpSpent;

  useEffect(() => {
    fetchJournal(campaignId).then(d => {
      setData(d);
      setDescription(d.description);
      setInventory(d.inventory);
      setNotes(d.notes);
      setAssets(d.assets);
      setBonds(d.bonds);
      setXpEarned(d.experienceEarned);
      setXpSpent(d.experienceSpent);
      setCompletedVows(d.completedVows ?? []);
    }).catch(() => {});
  }, [campaignId]);

  useEffect(() => {
    if (siteSuggestion) {
      setTab('sites');
      setShowSiteCreate(true);
      setSiteName(siteSuggestion.name);
      setSiteTheme(siteSuggestion.theme);
      setSiteDomain(siteSuggestion.domain);
      setSiteRank(siteSuggestion.rank);
    }
  }, [siteSuggestion]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const debounceSave = useCallback((patch: Parameters<typeof patchJournal>[1]) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      patchJournal(campaignId, patch);
    }, 800);
  }, [campaignId]);

  const handleDescChange = (val: string) => {
    setDescription(val);
    debounceSave({ description: val });
  };

  const handleInvChange = (val: string) => {
    setInventory(val);
    debounceSave({ inventory: val });
  };

  const handleNotesChange = (val: string) => {
    setNotes(val);
    debounceSave({ notes: val });
  };

  const handleXpEarnedChange = (delta: number) => {
    const next = Math.max(0, xpEarned + delta);
    setXpEarned(next);
    patchJournal(campaignId, { experienceEarned: next });
  };

  const handleAddAsset = (name: string) => {
    const newAsset: CharacterAsset = { name, abilities: [true, false, false], essence: 0 };
    const next = [...assets, newAsset];
    setAssets(next);
    if (xpAvailable >= NEW_ASSET_COST) {
      const nextSpent = xpSpent + NEW_ASSET_COST;
      setXpSpent(nextSpent);
      patchJournal(campaignId, { assets: next, experienceSpent: nextSpent });
    } else {
      patchJournal(campaignId, { assets: next });
    }
    setShowAssetPicker(false);
  };

  const handleRemoveAsset = (name: string) => {
    const next = assets.filter(a => a.name !== name);
    setAssets(next);
    patchJournal(campaignId, { assets: next });
  };

  const handleToggleAbility = (assetName: string, abilityIndex: number) => {
    const asset = assets.find(a => a.name === assetName);
    if (!asset) return;
    const isMarking = !asset.abilities[abilityIndex];
    if (isMarking && abilityIndex > 0 && xpAvailable < UPGRADE_COST) return;
    const nextAbilities = [...asset.abilities];
    nextAbilities[abilityIndex] = isMarking;
    const nextAssets = assets.map(a =>
      a.name === assetName ? { ...a, abilities: nextAbilities } : a
    );
    setAssets(nextAssets);
    if (isMarking && abilityIndex > 0) {
      const nextSpent = xpSpent + UPGRADE_COST;
      setXpSpent(nextSpent);
      patchJournal(campaignId, { assets: nextAssets, experienceSpent: nextSpent });
    } else if (!isMarking && abilityIndex > 0) {
      const nextSpent = Math.max(0, xpSpent - UPGRADE_COST);
      setXpSpent(nextSpent);
      patchJournal(campaignId, { assets: nextAssets, experienceSpent: nextSpent });
    } else {
      patchJournal(campaignId, { assets: nextAssets });
    }
  };

  const handleEssenceChange = (assetName: string, newEssence: number) => {
    const clamped = Math.max(0, Math.min(6, newEssence));
    const nextAssets = assets.map(a =>
      a.name === assetName ? { ...a, essence: clamped } : a
    );
    setAssets(nextAssets);
    patchJournal(campaignId, { assets: nextAssets });
  };

  const handleAddBond = () => {
    const name = newBondName.trim();
    if (!name || bonds.some(b => b.name.toLowerCase() === name.toLowerCase())) return;
    const next = [...bonds, { name, bonded: false }];
    setBonds(next);
    setNewBondName('');
    patchJournal(campaignId, { bonds: next });
  };

  const handleToggleBond = (name: string) => {
    const next = bonds.map(b => b.name === name ? { ...b, bonded: !b.bonded } : b);
    setBonds(next);
    patchJournal(campaignId, { bonds: next });
  };

  const handleRemoveBond = (name: string) => {
    const next = bonds.filter(b => b.name !== name);
    setBonds(next);
    patchJournal(campaignId, { bonds: next });
  };

  const handleCreate = async () => {
    if (!newName.trim()) return;
    const trackType = tab === 'journeys' ? 'journey' : 'vow';
    const track = await createProgressTrack(campaignId, {
      type: trackType,
      name: newName.trim(),
      rank: newRank,
    });
    setData(prev => prev ? { ...prev, progressTracks: [...prev.progressTracks, track] } : prev);
    setNewName('');
    setShowCreate(false);
  };

  const handleCreateSite = async () => {
    if (!siteName.trim()) return;
    const track = await createProgressTrack(campaignId, {
      type: 'delve',
      name: siteName.trim(),
      rank: siteRank,
      theme: siteTheme,
      domain: siteDomain,
    });
    const filledDenizens = siteDenizens
      .map((name, i) => ({ slotIndex: i, name }))
      .filter(d => d.name.trim());
    if (filledDenizens.length > 0 && track.id) {
      await setDenizenMatrix(campaignId, track.id, filledDenizens);
    }
    setData(prev => prev ? { ...prev, progressTracks: [...prev.progressTracks, track] } : prev);
    onSiteCreated?.({ ...track, theme: siteTheme, domain: siteDomain, denizenMatrix: filledDenizens.length > 0 ? filledDenizens.map(d => ({ ...d, floor: 0, ceiling: 0, label: DENIZEN_LABELS[d.slotIndex] })) : undefined });
    onRiskZonesChange?.(siteRiskZones);
    setSiteName('');
    setSiteDenizens(Array(12).fill(''));
    setSiteRiskZones(false);
    setShowSiteCreate(false);
  };

  const handleAddThreat = async () => {
    if (!threatName.trim()) return;
    const t = await createThreat(campaignId, threatName.trim(), threatCategory);
    setThreats(prev => [...prev, t]);
    setThreatName('');
    setShowThreatCreate(false);
  };

  const handleAdvanceThreat = async (threatId: string) => {
    const result = await advanceThreat(campaignId, threatId);
    setAdvanceResults(prev => ({ ...prev, [threatId]: result }));
    setThreats(prev => prev.map(t => t.id === threatId ? { ...t, menace: result.menace } : t));
  };

  const handleResolveThreat = async (threatId: string) => {
    await resolveThreat(campaignId, threatId);
    setThreats(prev => prev.filter(t => t.id !== threatId));
    setAdvanceResults(prev => {
      const next = { ...prev };
      delete next[threatId];
      return next;
    });
  };

  const handleHiatus = async () => {
    const result = await takeHiatus(campaignId);
    for (const tid of result.activeThreats) {
      const res = await advanceThreat(campaignId, tid);
      setAdvanceResults(prev => ({ ...prev, [tid]: res }));
      setThreats(prev => prev.map(t => t.id === tid ? { ...t, menace: res.menace } : t));
    }
    setHiatusConfirm(false);
  };

  const handleTrackUpdate = (id: string, progress: number, rank?: string) => {
    const updated = data?.progressTracks.find(t => t.id === id);
    setData(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        progressTracks: prev.progressTracks.map(t =>
          t.id === id ? { ...t, progress, ...(rank ? { rank } : {}) } : t
        ),
      };
    });
    if (updated?.type === 'delve') onSiteUpdated?.(progress, rank);
  };

  const handleTrackRemove = (id: string) => {
    const removed = data?.progressTracks.find(t => t.id === id);
    setData(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        progressTracks: prev.progressTracks.filter(t => t.id !== id),
      };
    });
    if (removed?.type === 'delve') onSiteRemoved?.();
  };

  const vowTracks = data?.progressTracks.filter(t => t.type === 'vow' || t.type === 'combat') ?? [];
  const journeyTracks = data?.progressTracks.filter(t => t.type === 'journey') ?? [];
  const bondCount = bonds.filter(b => b.bonded).length;

  const CORE_TABS: { id: Tab; label: string }[] = [
    { id: 'character', label: 'Character' },
    { id: 'assets', label: 'Assets' },
    { id: 'vows', label: 'Vows' },
    { id: 'journeys', label: 'Journeys' },
    { id: 'bonds', label: 'Bonds' },
  ];

  const DELVE_TABS: { id: Tab; label: string }[] = [
    { id: 'sites', label: 'Sites' },
    { id: 'threats', label: 'Threats' },
  ];

  const delveTracks = data?.progressTracks.filter(t => t.type === 'delve') ?? [];

  return (<>
    <div
      ref={panelRef}
      className="journal-panel"
      style={pos ? { position: 'fixed', left: pos.x, top: pos.y, transform: 'none' } : undefined}
    >
        <div className="journal-header" onMouseDown={handleDragStart} style={{ cursor: 'grab' }}>
          <div className="journal-tabs-rows">
            <div className="journal-tabs">
              {CORE_TABS.map(t => (
                <button
                  key={t.id}
                  className={`journal-tab${tab === t.id ? ' active' : ''}`}
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {includeDelve && (
              <div className="journal-tabs journal-tabs--delve">
                {DELVE_TABS.map(t => (
                  <button
                    key={t.id}
                    className={`journal-tab${tab === t.id ? ' active' : ''}`}
                    onClick={() => setTab(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="journal-header-actions">
            <button className="journal-close" onClick={onClose} aria-label="Close journal">✕</button>
          </div>
        </div>

        <div className="journal-body">
          {!data ? (
            <p className="journal-loading">Loading...</p>
          ) : tab === 'character' ? (
            <div className="journal-section">
              <label className="journal-field-label">Description</label>
              <textarea
                className="journal-textarea journal-textarea--short"
                value={description}
                onChange={e => handleDescChange(e.target.value)}
                placeholder="Appearance, personality, backstory..."
                rows={4}
              />
              <label className="journal-field-label">Inventory</label>
              <textarea
                className="journal-textarea journal-textarea--short"
                value={inventory}
                onChange={e => handleInvChange(e.target.value)}
                placeholder="Track your gear, supplies, and notable items..."
                rows={4}
              />
              <label className="journal-field-label">Notes</label>
              <textarea
                className="journal-textarea journal-textarea--short"
                value={notes}
                onChange={e => handleNotesChange(e.target.value)}
                placeholder="Personal notes, session reminders..."
                rows={4}
              />
            </div>
          ) : tab === 'assets' ? (
            <div className="journal-section">
              <div className="journal-xp-bar">
                <label className="journal-field-label">Experience</label>
                <div className="journal-xp-controls">
                  <div className="journal-xp-group">
                    <span className="journal-xp-label">Earned</span>
                    <button className="journal-xp-btn" onClick={() => handleXpEarnedChange(-1)} disabled={xpEarned <= 0}>-</button>
                    <span className="journal-xp-value">{xpEarned}</span>
                    <button className="journal-xp-btn" onClick={() => handleXpEarnedChange(1)}>+</button>
                  </div>
                  <div className="journal-xp-group">
                    <span className="journal-xp-label">Spent</span>
                    <span className="journal-xp-value">{xpSpent}</span>
                  </div>
                  <div className="journal-xp-group available">
                    <span className="journal-xp-label">Available</span>
                    <span className={`journal-xp-value${xpAvailable <= 0 ? ' zero' : ''}`}>{xpAvailable}</span>
                  </div>
                </div>
              </div>

              <div className="journal-assets-header">
                <label className="journal-field-label">Assets</label>
                <button
                  className="journal-add-btn"
                  onClick={() => { setShowAssetPicker(s => !s); setExpandedAsset(null); }}
                >
                  {showAssetPicker ? 'Cancel' : '+ Add Asset'}
                </button>
              </div>

              {showAssetPicker && (
                <div className="journal-asset-accordion">
                  {xpAvailable < NEW_ASSET_COST && (
                    <div className="journal-xp-warning">
                      New assets cost {NEW_ASSET_COST} XP ({xpAvailable} available)
                    </div>
                  )}
                  {ASSET_CATEGORIES.map(cat => {
                    const ownedNames = new Set(assets.map(a => a.name));
                    const available = ASSETS.filter(a => a.category === cat && !ownedNames.has(a.name));
                    if (available.length === 0) return null;
                    return (
                      <div key={cat} className="journal-asset-cat">
                        <div className="journal-asset-cat-name">{cat}</div>
                        {available.map(a => {
                          const expanded = expandedAsset === `pick:${a.name}`;
                          return (
                            <div key={a.name} className={`journal-asset-row${expanded ? ' journal-asset-row--expanded' : ''}`}>
                              <button
                                className="journal-asset-row-header"
                                onClick={() => setExpandedAsset(expanded ? null : `pick:${a.name}`)}
                              >
                                <span className="journal-asset-row-name">{a.name}</span>
                                <span className={`journal-asset-row-arrow${expanded ? ' open' : ''}`}>&#9662;</span>
                              </button>
                              {expanded && (
                                <div className="journal-asset-row-body">
                                  {a.flavor && <p className="journal-asset-row-flavor">{a.flavor}</p>}
                                  <ol className="journal-asset-row-abilities">
                                    {a.abilities.map((ab, i) => <li key={i}>{ab}</li>)}
                                  </ol>
                                  <button
                                    className="journal-asset-row-toggle"
                                    onClick={() => handleAddAsset(a.name)}
                                  >
                                    Add Asset
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              )}

              {assets.length > 0 ? (
                <div className="journal-asset-accordion">
                  {assets.map(a => {
                    const def = ASSET_MAP.get(a.name);
                    if (!def) return null;
                    const expanded = expandedAsset === `own:${a.name}`;
                    const marked = a.abilities.filter(Boolean).length;
                    return (
                      <div key={a.name} className={`journal-asset-row journal-asset-row--owned${expanded ? ' journal-asset-row--expanded' : ''}`}>
                        <button
                          className="journal-asset-row-header"
                          onClick={() => setExpandedAsset(expanded ? null : `own:${a.name}`)}
                        >
                          <span className="journal-asset-row-name">{a.name}</span>
                          <span className="journal-asset-pips">
                            {a.abilities.map((on, i) => (
                              <span key={i} className={`journal-asset-pip${on ? ' marked' : ''}`} />
                            ))}
                          </span>
                          {marked < 3 && <span className="journal-asset-upgrade-hint">{marked}/3</span>}
                          <span className={`journal-asset-row-arrow${expanded ? ' open' : ''}`}>&#9662;</span>
                        </button>
                        {expanded && (
                          <div className="journal-asset-row-body">
                            {def.flavor && <p className="journal-asset-row-flavor">{def.flavor}</p>}
                            <ol className="journal-asset-row-abilities">
                              {def.abilities.map((ab, i) => {
                                const isMarked = a.abilities[i] ?? false;
                                const canToggle = i === 0 || isMarked || xpAvailable >= UPGRADE_COST;
                                return (
                                  <li key={i} className={isMarked ? 'marked' : ''}>
                                    <button
                                      className={`journal-ability-check${isMarked ? ' checked' : ''}`}
                                      onClick={() => handleToggleAbility(a.name, i)}
                                      disabled={!canToggle}
                                      title={
                                        isMarked ? (i === 0 ? 'First ability always active' : 'Unmark (refund 2 XP)') :
                                        xpAvailable >= UPGRADE_COST ? `Mark (spend ${UPGRADE_COST} XP)` :
                                        'Not enough XP'
                                      }
                                    >
                                      {isMarked ? '✓' : ''}
                                    </button>
                                    <span className="journal-ability-text">{ab}</span>
                                    {!isMarked && i > 0 && (
                                      <span className="journal-ability-cost">{UPGRADE_COST} XP</span>
                                    )}
                                  </li>
                                );
                              })}
                            </ol>
                            {a.name === 'Invoke' && (
                              <div className="journal-essence-track">
                                <div className="journal-essence-header">
                                  <span className="journal-essence-label">Essence</span>
                                  <div className="journal-essence-controls">
                                    <button
                                      className="journal-xp-btn"
                                      onClick={() => handleEssenceChange(a.name, (a.essence ?? 0) - 1)}
                                      disabled={(a.essence ?? 0) <= 0}
                                    >-</button>
                                    <span className="journal-essence-value">{a.essence ?? 0}</span>
                                    <button
                                      className="journal-xp-btn"
                                      onClick={() => handleEssenceChange(a.name, (a.essence ?? 0) + 1)}
                                      disabled={(a.essence ?? 0) >= 6}
                                    >+</button>
                                    <span className="journal-essence-max">/ 6</span>
                                  </div>
                                </div>
                                <div className="journal-essence-boxes">
                                  {Array.from({ length: 6 }, (_, i) => (
                                    <div
                                      key={i}
                                      className={`journal-essence-box${i < (a.essence ?? 0) ? ' filled' : ''}`}
                                      onClick={() => handleEssenceChange(a.name, i < (a.essence ?? 0) ? i : i + 1)}
                                    />
                                  ))}
                                </div>
                                <div className="journal-essence-roll-section">
                                  <button
                                    className="journal-track-btn mark"
                                    onClick={() => {
                                      const actionDie = Math.ceil(Math.random() * 6);
                                      setEssenceRoll({ actionDie, wits: 0 });
                                    }}
                                  >
                                    Roll Essence (+wits)
                                  </button>
                                  {essenceRoll && (
                                    <div className="journal-essence-result">
                                      <span className="journal-essence-result-die">Action die: {essenceRoll.actionDie}</span>
                                      <span className="journal-essence-result-info">
                                        +{essenceRoll.actionDie} essence (max 6)
                                      </span>
                                      <button
                                        className="journal-track-btn complete"
                                        onClick={() => {
                                          handleEssenceChange(a.name, Math.min(6, (a.essence ?? 0) + essenceRoll.actionDie));
                                          setEssenceRoll(null);
                                        }}
                                      >
                                        Apply
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                            {a.name === 'Lightbearer' && (
                              <div className="journal-essence-track">
                                <div className="journal-essence-header">
                                  <span className="journal-essence-label">Light</span>
                                  <div className="journal-essence-controls">
                                    <button
                                      className="journal-xp-btn"
                                      onClick={() => handleEssenceChange(a.name, (a.essence ?? 0) - 1)}
                                      disabled={(a.essence ?? 0) <= 0}
                                    >-</button>
                                    <span className="journal-essence-value">{a.essence ?? 0}</span>
                                    <button
                                      className="journal-xp-btn"
                                      onClick={() => handleEssenceChange(a.name, (a.essence ?? 0) + 1)}
                                      disabled={(a.essence ?? 0) >= 6}
                                    >+</button>
                                    <span className="journal-essence-max">/ 6</span>
                                  </div>
                                </div>
                                <div className="journal-essence-boxes">
                                  {Array.from({ length: 6 }, (_, i) => (
                                    <div
                                      key={i}
                                      className={`journal-essence-box${i < (a.essence ?? 0) ? ' filled' : ''}`}
                                      onClick={() => handleEssenceChange(a.name, i < (a.essence ?? 0) ? i : i + 1)}
                                    />
                                  ))}
                                </div>
                              </div>
                            )}
                            {a.name === 'Commander' && (
                              <div className="journal-essence-track">
                                <div className="journal-essence-header">
                                  <span className="journal-essence-label">Strength</span>
                                  <div className="journal-essence-controls">
                                    <button
                                      className="journal-xp-btn"
                                      onClick={() => handleEssenceChange(a.name, (a.essence ?? 0) - 1)}
                                      disabled={(a.essence ?? 0) <= 0}
                                    >-</button>
                                    <span className="journal-essence-value">{a.essence ?? 0}</span>
                                    <button
                                      className="journal-xp-btn"
                                      onClick={() => handleEssenceChange(a.name, (a.essence ?? 0) + 1)}
                                      disabled={(a.essence ?? 0) >= 4}
                                    >+</button>
                                    <span className="journal-essence-max">/ 4</span>
                                  </div>
                                </div>
                                <div className="journal-essence-boxes">
                                  {Array.from({ length: 4 }, (_, i) => (
                                    <div
                                      key={i}
                                      className={`journal-essence-box${i < (a.essence ?? 0) ? ' filled' : ''}`}
                                      onClick={() => handleEssenceChange(a.name, i < (a.essence ?? 0) ? i : i + 1)}
                                    />
                                  ))}
                                </div>
                              </div>
                            )}
                            {a.name === 'Awakening' && (
                              <div className="journal-essence-track">
                                <div className="journal-essence-header">
                                  <span className="journal-essence-label">Simulacrum</span>
                                  <div className="journal-essence-controls">
                                    <button
                                      className="journal-xp-btn"
                                      onClick={() => handleEssenceChange(a.name, (a.essence ?? 0) - 1)}
                                      disabled={(a.essence ?? 0) <= 0}
                                    >-</button>
                                    <span className="journal-essence-value">{a.essence ?? 0}</span>
                                    <button
                                      className="journal-xp-btn"
                                      onClick={() => handleEssenceChange(a.name, (a.essence ?? 0) + 1)}
                                      disabled={(a.essence ?? 0) >= 6}
                                    >+</button>
                                    <span className="journal-essence-max">/ 6</span>
                                  </div>
                                </div>
                                <div className="journal-essence-boxes">
                                  {Array.from({ length: 6 }, (_, i) => (
                                    <div
                                      key={i}
                                      className={`journal-essence-box${i < (a.essence ?? 0) ? ' filled' : ''}`}
                                      onClick={() => handleEssenceChange(a.name, i < (a.essence ?? 0) ? i : i + 1)}
                                    />
                                  ))}
                                </div>
                              </div>
                            )}
                            {a.name === 'Fortune Hunter' && (
                              <div className="journal-essence-track">
                                <div className="journal-essence-header">
                                  <span className="journal-essence-label">Wealth</span>
                                  <div className="journal-essence-controls">
                                    <button
                                      className="journal-xp-btn"
                                      onClick={() => handleEssenceChange(a.name, (a.essence ?? 0) - 1)}
                                      disabled={(a.essence ?? 0) <= 0}
                                    >-</button>
                                    <span className="journal-essence-value">{a.essence ?? 0}</span>
                                    <button
                                      className="journal-xp-btn"
                                      onClick={() => handleEssenceChange(a.name, (a.essence ?? 0) + 1)}
                                      disabled={(a.essence ?? 0) >= 5}
                                    >+</button>
                                    <span className="journal-essence-max">/ 5</span>
                                  </div>
                                </div>
                                <div className="journal-essence-boxes">
                                  {Array.from({ length: 5 }, (_, i) => (
                                    <div
                                      key={i}
                                      className={`journal-essence-box${i < (a.essence ?? 0) ? ' filled' : ''}`}
                                      onClick={() => handleEssenceChange(a.name, i < (a.essence ?? 0) ? i : i + 1)}
                                    />
                                  ))}
                                </div>
                              </div>
                            )}
                            <button
                              className="journal-asset-row-toggle remove"
                              onClick={() => handleRemoveAsset(a.name)}
                            >
                              Remove Asset
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : !showAssetPicker && (
                <p className="journal-empty">No assets. Add your starting assets above.</p>
              )}
            </div>
          ) : tab === 'vows' || tab === 'journeys' ? (
            <div className="journal-section">
              <div className="journal-progress-header">
                <label className="journal-field-label">
                  {tab === 'vows' ? 'Iron Vows' : 'Journeys'}
                </label>
                <div className="journal-progress-header-actions">
                  {tab === 'vows' && (
                    <button
                      className="journal-add-btn"
                      onClick={() => { setShowHistory(s => !s); setShowCreate(false); }}
                    >
                      {showHistory ? 'Active' : 'History'}
                    </button>
                  )}
                  {!showHistory && (
                    <button
                      className="journal-add-btn"
                      onClick={() => { setShowCreate(s => !s); setShowHistory(false); }}
                    >
                      {showCreate ? 'Cancel' : tab === 'vows' ? '+ New Vow' : '+ New Journey'}
                    </button>
                  )}
                </div>
              </div>

              {showCreate && (
                <div className="journal-create-form">
                  <div className="journal-create-row">
                    <input
                      className="journal-input"
                      value={newName}
                      onChange={e => setNewName(e.target.value)}
                      placeholder={tab === 'vows' ? 'Vow name...' : 'Journey name...'}
                      onKeyDown={e => e.key === 'Enter' && handleCreate()}
                    />
                  </div>
                  <div className="journal-create-row">
                    <div className="journal-rank-pills">
                      {RANKS.map(r => (
                        <button
                          key={r}
                          className={`journal-rank-pill${newRank === r ? ' active' : ''}`}
                          onClick={() => setNewRank(r)}
                        >
                          {r}
                          <span className="journal-rank-ticks">+{TICKS_PER_MARK[r]}</span>
                        </button>
                      ))}
                    </div>
                    <button className="journal-create-btn" onClick={handleCreate} disabled={!newName.trim()}>
                      Create
                    </button>
                  </div>
                </div>
              )}

              {showHistory && tab === 'vows' ? (
                completedVows.length === 0 ? (
                  <p className="journal-empty">No fulfilled vows yet.</p>
                ) : <div className="journal-track-list">
                  {completedVows.map(v => (
                    <div key={v.id} className="journal-history-entry">
                      <div className="journal-history-top">
                        <span className="journal-history-name">{v.name}</span>
                        <div className="journal-history-right">
                          <span className={`journal-history-outcome journal-history-outcome--${v.outcome ?? 'unknown'}`}>
                            {v.outcome === 'strong_hit' ? 'Strong Hit'
                              : v.outcome === 'weak_hit' ? 'Weak Hit'
                              : v.outcome === 'miss' ? 'Miss'
                              : v.outcome === 'forsaken' ? 'Forsaken'
                              : 'Completed'}
                          </span>
                          <button className="journal-history-delete" onClick={() => setDeleteHistoryTarget(v)} title="Delete">✕</button>
                        </div>
                      </div>
                      <div className="journal-history-details">
                        <span>{v.rank}</span>
                        <span>{Math.floor(v.progress / 4)}/10 progress</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (tab === 'vows' ? vowTracks : journeyTracks).length === 0 && !showCreate ? (
                <p className="journal-empty">
                  {tab === 'vows'
                    ? 'No active vows. Swear an iron vow to begin.'
                    : 'No active journeys. Undertake a journey to begin.'}
                </p>
              ) : (
                <div className="journal-track-list">
                  {(tab === 'vows' ? vowTracks : journeyTracks).map(t => (
                    <TrackCard
                      key={t.id}
                      track={t}
                      campaignId={campaignId}
                      isPinned={pinnedIds.includes(t.id)}
                      onUpdate={handleTrackUpdate}
                      onRemove={handleTrackRemove}
                      onTogglePin={(track) => {
                        if (pinnedIds.includes(track.id)) {
                          onUnpin(track.id);
                        } else {
                          onPin(track);
                        }
                      }}
                      onXpGain={(xp) => {
                        const next = xpEarned + xp;
                        setXpEarned(next);
                        patchJournal(campaignId, { experienceEarned: next });
                      }}
                      onVowCompleted={(vow) => setCompletedVows(prev => [vow, ...prev])}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : tab === 'bonds' ? (
            <div className="journal-section">
              <div className="journal-progress-header">
                <label className="journal-field-label">
                  Bonds ({bondCount} forged)
                </label>
                <ProgressBar progress={bondCount} />
              </div>

              <div className="journal-bond-add">
                <input
                  className="journal-input"
                  value={newBondName}
                  onChange={e => setNewBondName(e.target.value)}
                  placeholder="Add bond name..."
                  onKeyDown={e => e.key === 'Enter' && handleAddBond()}
                />
                <button
                  className="journal-create-btn"
                  onClick={handleAddBond}
                  disabled={!newBondName.trim()}
                >
                  Add
                </button>
              </div>

              {bonds.length === 0 ? (
                <p className="journal-empty">No bonds yet. Add NPCs you encounter above.</p>
              ) : (
                <div className="journal-bond-list">
                  {bonds.map(b => (
                    <div key={b.name} className={`journal-bond-entry${b.bonded ? ' bonded' : ''}`}>
                      <button
                        className={`journal-bond-toggle${b.bonded ? ' active' : ''}`}
                        onClick={() => handleToggleBond(b.name)}
                        title={b.bonded ? 'Remove bond' : 'Forge bond'}
                      >
                        {b.bonded ? '✓' : ''}
                      </button>
                      <span className="journal-bond-name">{b.name}</span>
                      <button
                        className="journal-bond-remove"
                        onClick={() => handleRemoveBond(b.name)}
                        title="Remove NPC"
                      >✕</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : tab === 'sites' ? (
            <div className="journal-section">
              <div className="journal-progress-header">
                <label className="journal-field-label">Delve Sites</label>
                <button
                  className="journal-add-btn"
                  onClick={() => setShowSiteCreate(s => !s)}
                >
                  {showSiteCreate ? 'Cancel' : 'Discover a Site'}
                </button>
              </div>

              {showSiteCreate && (
                <div className="site-create-form">
                  <input
                    className="journal-input"
                    value={siteName}
                    onChange={e => setSiteName(e.target.value)}
                    placeholder="Site name..."
                    onKeyDown={e => e.key === 'Enter' && handleCreateSite()}
                    autoFocus
                  />
                  <div className="site-create-section">
                    <label className="site-create-label">Theme</label>
                    <select className="site-create-select" value={siteTheme} onChange={e => setSiteTheme(e.target.value)}>
                      {DELVE_THEMES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="site-create-section">
                    <label className="site-create-label">Domain</label>
                    <select className="site-create-select" value={siteDomain} onChange={e => setSiteDomain(e.target.value)}>
                      {DELVE_DOMAINS.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                  <div className="site-create-section">
                    <label className="site-create-label">Rank</label>
                    <select className="site-create-select" value={siteRank} onChange={e => setSiteRank(e.target.value)}>
                      {RANKS.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </div>
                  <details className="site-denizen-details">
                    <summary className="site-create-label" style={{ cursor: 'pointer' }}>Denizen Matrix (optional)</summary>
                    <div className="site-denizen-grid">
                      {DENIZEN_LABELS.map((label, i) => (
                        <div key={i} className="site-denizen-row">
                          <span className="site-denizen-label">{label}</span>
                          <input
                            className="site-denizen-input"
                            placeholder="Denizen name..."
                            value={siteDenizens[i]}
                            onChange={e => {
                              const next = [...siteDenizens];
                              next[i] = e.target.value;
                              setSiteDenizens(next);
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  </details>
                  <label className="site-riskzones-toggle">
                    <input type="checkbox" checked={siteRiskZones} onChange={e => setSiteRiskZones(e.target.checked)} />
                    Use Risk Zones
                  </label>
                  <button className="site-create-begin" onClick={handleCreateSite} disabled={!siteName.trim()}>
                    Begin Delve
                  </button>
                </div>
              )}

              {delveTracks.length === 0 && !showSiteCreate ? (
                <p className="journal-empty">No active sites. Discover a site to begin delving.</p>
              ) : (
                <div className="journal-track-list">
                  {delveTracks.map(t => (
                    <TrackCard
                      key={t.id}
                      track={t}
                      campaignId={campaignId}
                      isPinned={pinnedIds.includes(t.id)}
                      onUpdate={handleTrackUpdate}
                      onRemove={handleTrackRemove}
                      onTogglePin={(track) => {
                        if (pinnedIds.includes(track.id)) {
                          onUnpin(track.id);
                        } else {
                          onPin(track);
                        }
                      }}
                      onXpGain={() => {}}
                      onVowCompleted={() => {}}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : tab === 'threats' ? (
            <div className="journal-section">
              <div className="journal-progress-header">
                <label className="journal-field-label">Threats</label>
                <div className="journal-progress-header-actions">
                  <button
                    className="journal-add-btn"
                    onClick={() => setHiatusConfirm(true)}
                  >
                    Take a Hiatus
                  </button>
                  <button
                    className="journal-add-btn"
                    onClick={() => setShowThreatCreate(s => !s)}
                  >
                    {showThreatCreate ? 'Cancel' : '+ Add Threat'}
                  </button>
                </div>
              </div>

              {showThreatCreate && (
                <div className="journal-create-form">
                  <div className="journal-create-row">
                    <input
                      className="journal-input"
                      value={threatName}
                      onChange={e => setThreatName(e.target.value)}
                      placeholder="Threat name..."
                      onKeyDown={e => e.key === 'Enter' && handleAddThreat()}
                    />
                  </div>
                  <div className="journal-create-row">
                    <select className="journal-select" value={threatCategory} onChange={e => setThreatCategory(e.target.value)} style={{ flex: 1 }}>
                      {THREAT_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <button className="journal-create-btn" onClick={handleAddThreat} disabled={!threatName.trim()}>
                      Add
                    </button>
                  </div>
                </div>
              )}

              {threats.length === 0 && !showThreatCreate ? (
                <p className="journal-empty">No active threats.</p>
              ) : (
                <div className="journal-track-list">
                  {threats.map(t => {
                    const menaceBoxes = Math.floor(t.menace / 4);
                    const result = advanceResults[t.id];
                    return (
                      <div key={t.id} className="journal-track">
                        <div className="journal-track-header">
                          <span className="journal-track-name">{t.name}</span>
                        </div>
                        <span className="journal-track-meta">{t.category}</span>
                        <div className="journal-progress" style={{ width: '100%', marginTop: 4 }}>
                          <div className="journal-progress-boxes" style={{ flex: 1 }}>
                            {Array.from({ length: 10 }, (_, i) => (
                              <div
                                key={i}
                                className={`journal-pbox${i < menaceBoxes ? ' filled' : ''}`}
                              />
                            ))}
                          </div>
                          <span className="journal-progress-label">{menaceBoxes}/10</span>
                        </div>
                        {result && (
                          <div className="threat-advance-result">
                            <span className="threat-advance-roll">Roll: {result.roll}</span>
                            <span className="threat-advance-desc">{result.result}</span>
                            {result.achieved && <span className="threat-advance-achieved">Threat achieved!</span>}
                          </div>
                        )}
                        <div className="journal-track-actions">
                          <button className="journal-track-btn mark" onClick={() => handleAdvanceThreat(t.id)}>
                            Advance
                          </button>
                          <button className="journal-track-btn complete" onClick={() => handleResolveThreat(t.id)}>
                            Resolve
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}
        </div>
    </div>

      {deleteHistoryTarget && createPortal(
        <div className="dice-overlay" onClick={() => setDeleteHistoryTarget(null)}>
          <div className="dice-panel" onClick={e => e.stopPropagation()}>
            <div className="dice-title">
              <span className="dice-move-name">Delete Vow History</span>
            </div>
            <p className="fulfill-xp-info">
              Permanently delete <strong>{deleteHistoryTarget.name}</strong> from your vow history?
            </p>
            <div className="dice-actions">
              <button className="dice-btn dice-btn--roll" onClick={() => setDeleteHistoryTarget(null)}>Cancel</button>
              <button className="dice-btn dice-btn--burn" onClick={async () => {
                await deleteProgressTrack(campaignId, deleteHistoryTarget.id);
                setCompletedVows(prev => prev.filter(v => v.id !== deleteHistoryTarget.id));
                setDeleteHistoryTarget(null);
              }}>Delete</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {hiatusConfirm && createPortal(
        <div className="dice-overlay" onClick={() => setHiatusConfirm(false)}>
          <div className="dice-panel" onClick={e => e.stopPropagation()}>
            <div className="dice-title">
              <span className="dice-move-name">Take a Hiatus</span>
            </div>
            <p className="fulfill-xp-info">
              Full recovery, but all threats advance. Are you sure?
            </p>
            <div className="dice-actions">
              <button className="dice-btn dice-btn--roll" onClick={() => setHiatusConfirm(false)}>Cancel</button>
              <button className="dice-btn dice-btn--burn" onClick={handleHiatus}>Take Hiatus</button>
            </div>
          </div>
        </div>,
        document.body
      )}
  </>);
}
