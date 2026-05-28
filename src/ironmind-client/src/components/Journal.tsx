import { useState, useEffect, useRef, useCallback } from 'react';
import {
  fetchJournal, patchJournal,
  createProgressTrack, tickProgress, completeProgress, setProgress,
  type JournalData, type JournalTrack, type CharacterAsset, type BondEntry,
} from '../services/api';
import { ASSETS, ASSET_MAP, ASSET_CATEGORIES } from '../data/assets';
import './Journal.css';

interface Props {
  campaignId: string;
  pinnedIds: string[];
  onPin: (track: JournalTrack) => void;
  onUnpin: (trackId: string) => void;
  onClose: () => void;
}

type Tab = 'character' | 'assets' | 'vows' | 'bonds';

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

function TrackCard({
  track, campaignId, isPinned, onUpdate, onRemove, onTogglePin,
}: {
  track: JournalTrack;
  campaignId: string;
  isPinned: boolean;
  onUpdate: (id: string, progress: number) => void;
  onRemove: (id: string) => void;
  onTogglePin: (track: JournalTrack) => void;
}) {
  const ticks = TICKS_PER_MARK[track.rank] ?? 4;

  const handleTick = async () => {
    const res = await tickProgress(campaignId, track.id);
    onUpdate(track.id, res.progress);
  };

  const handleProgressChange = async (newProgress: number) => {
    const res = await setProgress(campaignId, track.id, newProgress);
    onUpdate(track.id, res.progress);
  };

  const handleComplete = async () => {
    await completeProgress(campaignId, track.id);
    onRemove(track.id);
  };

  return (
    <div className="journal-track">
      <div className="journal-track-header">
        <span className="journal-track-name">{track.name}</span>
        <span className="journal-track-meta">
          {track.type} · {track.rank} · +{ticks} ticks/mark
        </span>
      </div>
      <ProgressBar progress={track.progress} onProgressChange={handleProgressChange} />
      <div className="journal-track-actions">
        <button className="journal-track-btn mark" onClick={handleTick}>
          Mark Progress
        </button>
        <button className="journal-track-btn pin" onClick={() => onTogglePin(track)}>
          {isPinned ? 'Unpin' : 'Pin'}
        </button>
        <button className="journal-track-btn complete" onClick={handleComplete}>
          Fulfill
        </button>
      </div>
    </div>
  );
}

export function Journal({ campaignId, pinnedIds, onPin, onUnpin, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('character');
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
  const [assets, setAssets] = useState<CharacterAsset[]>([]);
  const [xpEarned, setXpEarned] = useState(0);
  const [xpSpent, setXpSpent] = useState(0);
  const [bonds, setBonds] = useState<BondEntry[]>([]);
  const [newBondName, setNewBondName] = useState('');
  const [showAssetPicker, setShowAssetPicker] = useState(false);
  const [expandedAsset, setExpandedAsset] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newType, setNewType] = useState('vow');
  const [newName, setNewName] = useState('');
  const [newRank, setNewRank] = useState('dangerous');
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const xpAvailable = xpEarned - xpSpent;

  useEffect(() => {
    fetchJournal(campaignId).then(d => {
      setData(d);
      setDescription(d.description);
      setInventory(d.inventory);
      setAssets(d.assets);
      setBonds(d.bonds);
      setXpEarned(d.experienceEarned);
      setXpSpent(d.experienceSpent);
    }).catch(() => {});
  }, [campaignId]);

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

  const handleXpEarnedChange = (delta: number) => {
    const next = Math.max(0, xpEarned + delta);
    setXpEarned(next);
    patchJournal(campaignId, { experienceEarned: next });
  };

  const handleAddAsset = (name: string) => {
    const newAsset: CharacterAsset = { name, abilities: [true, false, false] };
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
    const track = await createProgressTrack(campaignId, {
      type: newType,
      name: newName.trim(),
      rank: newRank,
    });
    setData(prev => prev ? { ...prev, progressTracks: [...prev.progressTracks, track] } : prev);
    setNewName('');
    setShowCreate(false);
  };

  const handleTrackUpdate = (id: string, progress: number) => {
    setData(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        progressTracks: prev.progressTracks.map(t =>
          t.id === id ? { ...t, progress } : t
        ),
      };
    });
  };

  const handleTrackRemove = (id: string) => {
    setData(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        progressTracks: prev.progressTracks.filter(t => t.id !== id),
      };
    });
  };

  const vowTracks = data?.progressTracks.filter(t => t.type === 'vow' || t.type === 'journey' || t.type === 'combat') ?? [];
  const bondCount = bonds.filter(b => b.bonded).length;

  const TABS: { id: Tab; label: string }[] = [
    { id: 'character', label: 'Character' },
    { id: 'assets', label: 'Assets' },
    { id: 'vows', label: 'Vows' },
    { id: 'bonds', label: 'Bonds' },
  ];

  return (
    <div
      ref={panelRef}
      className="journal-panel"
      style={pos ? { position: 'fixed', left: pos.x, top: pos.y, transform: 'none' } : undefined}
    >
        <div className="journal-header" onMouseDown={handleDragStart} style={{ cursor: 'grab' }}>
          <div className="journal-tabs">
            {TABS.map(t => (
              <button
                key={t.id}
                className={`journal-tab${tab === t.id ? ' active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button className="journal-close" onClick={onClose} aria-label="Close journal">✕</button>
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
          ) : tab === 'vows' ? (
            <div className="journal-section">
              <div className="journal-progress-header">
                <label className="journal-field-label">Active Vows & Journeys</label>
                <button
                  className="journal-add-btn"
                  onClick={() => setShowCreate(s => !s)}
                >
                  {showCreate ? 'Cancel' : '+ New Track'}
                </button>
              </div>

              {showCreate && (
                <div className="journal-create-form">
                  <div className="journal-create-row">
                    <select
                      className="journal-select"
                      value={newType}
                      onChange={e => setNewType(e.target.value)}
                    >
                      <option value="vow">Vow</option>
                      <option value="journey">Journey</option>
                    </select>
                    <input
                      className="journal-input"
                      value={newName}
                      onChange={e => setNewName(e.target.value)}
                      placeholder="Track name..."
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

              {vowTracks.length === 0 && !showCreate ? (
                <p className="journal-empty">No active vows or journeys. Swear a vow to begin.</p>
              ) : (
                <div className="journal-track-list">
                  {vowTracks.map(t => (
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
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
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
                        className="journal-asset-remove"
                        onClick={() => handleRemoveBond(b.name)}
                        title="Remove NPC"
                      >✕</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
    </div>
  );
}
