import { useState, useEffect, useRef, useCallback } from 'react';
import {
  fetchJournal, patchJournal,
  createProgressTrack, tickProgress, completeProgress, setProgress,
  type JournalData, type JournalTrack,
} from '../services/api';
import './Journal.css';

interface Props {
  campaignId: string;
  pinnedIds: string[];
  onPin: (track: JournalTrack) => void;
  onUnpin: (trackId: string) => void;
  onClose: () => void;
}

type Tab = 'character' | 'inventory' | 'progress';

const RANKS = ['troublesome', 'dangerous', 'formidable', 'extreme', 'epic'] as const;
const TRACK_TYPES = [
  { value: 'vow', label: 'Vow' },
  { value: 'journey', label: 'Journey' },
  { value: 'connection', label: 'Connection' },
] as const;

const TICKS_PER_MARK: Record<string, number> = {
  troublesome: 12,
  dangerous: 8,
  formidable: 4,
  extreme: 2,
  epic: 1,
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
  const [description, setDescription] = useState('');
  const [inventory, setInventory] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newType, setNewType] = useState('vow');
  const [newName, setNewName] = useState('');
  const [newRank, setNewRank] = useState('dangerous');
  const saveTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    fetchJournal(campaignId).then(d => {
      setData(d);
      setDescription(d.description);
      setInventory(d.inventory);
    }).catch(() => {});
  }, [campaignId]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const debounceSave = useCallback((patch: { description?: string; inventory?: string }) => {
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

  const TABS: { id: Tab; label: string }[] = [
    { id: 'character', label: 'Character' },
    { id: 'inventory', label: 'Inventory' },
    { id: 'progress', label: 'Vows & Progress' },
  ];

  return (
    <div className="journal-overlay" onClick={onClose}>
      <div className="journal-panel" onClick={e => e.stopPropagation()}>
        <div className="journal-header">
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
              <label className="journal-field-label">Description & Notes</label>
              <textarea
                className="journal-textarea"
                value={description}
                onChange={e => handleDescChange(e.target.value)}
                placeholder="Describe your character — appearance, personality, backstory, goals..."
                rows={12}
              />
            </div>
          ) : tab === 'inventory' ? (
            <div className="journal-section">
              <label className="journal-field-label">Inventory & Equipment</label>
              <textarea
                className="journal-textarea"
                value={inventory}
                onChange={e => handleInvChange(e.target.value)}
                placeholder="Track your gear, supplies, and notable items..."
                rows={12}
              />
            </div>
          ) : (
            <div className="journal-section">
              <div className="journal-progress-header">
                <label className="journal-field-label">Active Tracks</label>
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
                      {TRACK_TYPES.map(t => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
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

              {data.progressTracks.length === 0 && !showCreate ? (
                <p className="journal-empty">No active tracks. Swear a vow or begin a journey.</p>
              ) : (
                <div className="journal-track-list">
                  {data.progressTracks.map(t => (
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
          )}
        </div>
      </div>
    </div>
  );
}
