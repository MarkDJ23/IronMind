import { useState, useRef, useCallback, useEffect } from 'react';
import type { ProgressTrack, MapLabel } from '../types/game';
import { createProgressTrack, type JournalTrack } from '../services/api';
import './IronlandsMap.css';

interface Region {
  id: string;
  name: string;
  x: number;
  y: number;
}

interface JourneyRoute {
  fromId: string;
  toId: string;
}

type Tool = 'none' | 'add' | 'move' | 'remove';

const REGIONS: Region[] = [
  { id: 'shattered-wastes',  name: 'Shattered Wastes',  x: 54, y: 7  },
  { id: 'veiled-mountains',  name: 'Veiled Mountains',  x: 42, y: 22 },
  { id: 'tempest-hills',     name: 'Tempest Hills',     x: 40, y: 30 },
  { id: 'hinterlands',       name: 'Hinterlands',       x: 42, y: 40 },
  { id: 'deep-wilds',        name: 'Deep Wilds',        x: 38, y: 58 },
  { id: 'havens',            name: 'Havens',             x: 56, y: 54 },
  { id: 'ragged-coast',      name: 'Ragged Coast',      x: 26, y: 68 },
  { id: 'barrier-islands',   name: 'Barrier Islands',    x: 17, y: 83 },
  { id: 'flooded-lands',     name: 'Flooded Lands',     x: 63, y: 76 },
];

function matchRegion(location: string | null): Region | null {
  if (!location) return null;
  const lower = location.toLowerCase();
  return REGIONS.find(r => lower.includes(r.name.toLowerCase())) ?? null;
}

function getLabelsKey(campaignId: string) {
  return `ironmind-map-labels-${campaignId}`;
}

function getRouteKey(campaignId: string) {
  return `ironmind-map-route-${campaignId}`;
}

function loadLabels(campaignId: string): MapLabel[] {
  try {
    return JSON.parse(localStorage.getItem(getLabelsKey(campaignId)) ?? '[]');
  } catch { return []; }
}

function saveLabels(campaignId: string, labels: MapLabel[]) {
  localStorage.setItem(getLabelsKey(campaignId), JSON.stringify(labels));
}

function loadRoute(campaignId: string): JourneyRoute | null {
  try {
    const raw = localStorage.getItem(getRouteKey(campaignId));
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function saveRoute(campaignId: string, route: JourneyRoute | null) {
  if (route) {
    localStorage.setItem(getRouteKey(campaignId), JSON.stringify(route));
  } else {
    localStorage.removeItem(getRouteKey(campaignId));
  }
}

function getPlayerKey(campaignId: string) {
  return `ironmind-map-player-${campaignId}`;
}

function loadPlayerLabel(campaignId: string): string | null {
  return localStorage.getItem(getPlayerKey(campaignId));
}

function savePlayerLabel(campaignId: string, labelId: string | null) {
  if (labelId) {
    localStorage.setItem(getPlayerKey(campaignId), labelId);
  } else {
    localStorage.removeItem(getPlayerKey(campaignId));
  }
}

const RANKS = ['troublesome', 'dangerous', 'formidable', 'extreme', 'epic'] as const;

let nextLabelId = 0;

interface Props {
  currentLocation: string | null;
  activeJourney: ProgressTrack | null;
  campaignId: string;
  journeySuggestion?: { name: string; rank: string } | null;
  onClose: () => void;
  onCreateJourney?: (track: JournalTrack, route: JourneyRoute) => void;
  onClearJourney?: () => void;
}

export function IronlandsMap({ currentLocation, activeJourney, campaignId, journeySuggestion, onClose, onCreateJourney, onClearJourney }: Props) {
  const [showLabels, setShowLabels] = useState(true);
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [fitted, setFitted] = useState(false);
  const [panning, setPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  const [tool, setTool] = useState<Tool>(() => journeySuggestion ? 'add' : 'none');
  const [labels, setLabels] = useState<MapLabel[]>(() => loadLabels(campaignId));
  const [addingAt, setAddingAt] = useState<{ x: number; y: number } | null>(null);
  const [addText, setAddText] = useState('');
  const [movingLabel, setMovingLabel] = useState<string | null>(null);
  const addInputRef = useRef<HTMLInputElement>(null);

  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [journeyRoute, setJourneyRoute] = useState<JourneyRoute | null>(() => loadRoute(campaignId));
  const [playerLabelId, setPlayerLabelId] = useState<string | null>(() => loadPlayerLabel(campaignId));

  const [pendingRemove, setPendingRemove] = useState<string | null>(null);
  const [pendingRoute, setPendingRoute] = useState<{ fromId: string; toId: string } | null>(null);
  const [journeyRank, setJourneyRank] = useState<string>('dangerous');
  const [journeyName, setJourneyName] = useState('');
  const [creatingJourney, setCreatingJourney] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const transformRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (addingAt) { setAddingAt(null); setAddText(''); }
        else if (selectedLabel) setSelectedLabel(null);
        else if (tool !== 'none') setTool('none');
        else onClose();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose, tool, addingAt, selectedLabel]);

  useEffect(() => {
    if (addingAt && addInputRef.current) addInputRef.current.focus();
  }, [addingAt]);

  const fitToViewport = useCallback(() => {
    const container = containerRef.current;
    const img = transformRef.current?.querySelector('img');
    if (!container || !img || !img.naturalWidth) return;
    const vw = container.clientWidth;
    const vh = container.clientHeight;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const s = Math.max(vw / iw, vh / ih);
    const tx = (vw - iw * s) / 2;
    const ty = (vh - ih * s) / 2;
    setScale(s);
    setTranslate({ x: tx, y: ty });
  }, []);

  useEffect(() => {
    if (fitted) return;
    const img = transformRef.current?.querySelector('img');
    if (!img) return;
    const tryFit = () => {
      if (img.naturalWidth > 0) { fitToViewport(); setFitted(true); }
    };
    tryFit();
    img.addEventListener('load', tryFit);
    return () => img.removeEventListener('load', tryFit);
  }, [fitted, fitToViewport]);

  const handlePanDown = useCallback((e: React.PointerEvent) => {
    if (e.button === 1 || (tool === 'none' && e.button === 0)) {
      e.preventDefault();
      setPanning(true);
      setPanStart({ x: e.clientX - translate.x, y: e.clientY - translate.y });
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
  }, [tool, translate]);

  const handlePanMove = useCallback((e: React.PointerEvent) => {
    if (!panning) return;
    setTranslate({ x: e.clientX - panStart.x, y: e.clientY - panStart.y });
  }, [panning, panStart]);

  const handlePanUp = useCallback(() => {
    setPanning(false);
  }, []);

  const updateLabels = useCallback((updated: MapLabel[]) => {
    setLabels(updated);
    saveLabels(campaignId, updated);
  }, [campaignId]);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    const newScale = Math.min(Math.max(scale * delta, 0.5), 5);

    const scaleChange = newScale / scale;
    const newX = mouseX - (mouseX - translate.x) * scaleChange;
    const newY = mouseY - (mouseY - translate.y) * scaleChange;

    setScale(newScale);
    setTranslate({ x: newX, y: newY });
  }, [scale, translate]);

  const clientToPercent = useCallback((clientX: number, clientY: number): { x: number; y: number } | null => {
    const el = transformRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 100,
      y: ((clientY - rect.top) / rect.height) * 100,
    };
  }, []);

  const handleViewportClick = useCallback((e: React.MouseEvent) => {
    if (tool === 'add') {
      const pos = clientToPercent(e.clientX, e.clientY);
      if (pos) {
        setAddingAt(pos);
        setAddText(journeySuggestion ? journeySuggestion.name.replace(/^Journey to /i, '') : '');
      }
    }
    if (tool === 'none') {
      setSelectedLabel(null);
    }
  }, [tool, clientToPercent, journeySuggestion]);

  const handleAddConfirm = useCallback(() => {
    if (!addingAt || !addText.trim()) return;
    const newLabel: MapLabel = {
      id: `label-${Date.now()}-${nextLabelId++}`,
      text: addText.trim(),
      x: addingAt.x,
      y: addingAt.y,
    };
    const updated = [...labels, newLabel];
    updateLabels(updated);
    setAddingAt(null);
    setAddText('');

    if (journeySuggestion && playerLabelId) {
      const from = updated.find(l => l.id === playerLabelId);
      if (from) {
        setPendingRoute({ fromId: playerLabelId, toId: newLabel.id });
        setJourneyName(`Journey to ${newLabel.text}`);
        setJourneyRank(journeySuggestion.rank);
        setTool('none');
      }
    }
  }, [addingAt, addText, labels, updateLabels, journeySuggestion, playerLabelId]);

  const handleLabelClick = useCallback((labelId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (tool === 'none') {
      if (!selectedLabel) {
        setSelectedLabel(labelId);
      } else if (selectedLabel === labelId) {
        setSelectedLabel(null);
      } else {
        const to = labels.find(l => l.id === labelId);
        setPendingRoute({ fromId: selectedLabel, toId: labelId });
        setJourneyName(to ? `Journey to ${to.text}` : '');
        setJourneyRank('dangerous');
        setSelectedLabel(null);
      }
    }
  }, [tool, labels, selectedLabel]);

  const handleLabelPointerDown = useCallback((labelId: string, e: React.PointerEvent) => {
    e.stopPropagation();
    if (tool !== 'move') return;
    e.preventDefault();
    setMovingLabel(labelId);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }, [tool]);

  const handleLabelPointerMove = useCallback((e: React.PointerEvent) => {
    if (!movingLabel) return;
    const pos = clientToPercent(e.clientX, e.clientY);
    if (pos) {
      setLabels(prev => prev.map(l => l.id === movingLabel ? { ...l, x: pos.x, y: pos.y } : l));
    }
  }, [movingLabel, clientToPercent]);

  const handleLabelPointerUp = useCallback(() => {
    if (movingLabel) {
      saveLabels(campaignId, labels);
      setMovingLabel(null);
    }
  }, [movingLabel, campaignId, labels]);

  const handleClearRoute = useCallback(() => {
    if (journeyRoute) {
      setPlayerLabelId(journeyRoute.toId);
      savePlayerLabel(campaignId, journeyRoute.toId);
    }
    setJourneyRoute(null);
    saveRoute(campaignId, null);
    setSelectedLabel(null);
    onClearJourney?.();
  }, [campaignId, journeyRoute, onClearJourney]);

  const handleJourneyConfirm = useCallback(async () => {
    if (!pendingRoute || !onCreateJourney) return;
    const from = labels.find(l => l.id === pendingRoute.fromId);
    const to = labels.find(l => l.id === pendingRoute.toId);
    const name = journeyName.trim() || `${from?.text ?? '?'} → ${to?.text ?? '?'}`;
    setCreatingJourney(true);
    try {
      const track = await createProgressTrack(campaignId, {
        type: 'journey',
        name,
        rank: journeyRank,
      });
      const route: JourneyRoute = { fromId: pendingRoute.fromId, toId: pendingRoute.toId };
      setJourneyRoute(route);
      saveRoute(campaignId, route);
      onCreateJourney(track, route);
      setPendingRoute(null);
    } finally {
      setCreatingJourney(false);
    }
  }, [pendingRoute, journeyName, journeyRank, campaignId, labels, onCreateJourney]);

  const handleJourneyCancel = useCallback(() => {
    setPendingRoute(null);
  }, []);

  const handleRemoveConfirm = useCallback(() => {
    if (!pendingRemove) return;
    updateLabels(labels.filter(l => l.id !== pendingRemove));
    if (journeyRoute && (journeyRoute.fromId === pendingRemove || journeyRoute.toId === pendingRemove)) {
      setJourneyRoute(null);
      saveRoute(campaignId, null);
    }
    if (playerLabelId === pendingRemove) {
      setPlayerLabelId(null);
      savePlayerLabel(campaignId, null);
    }
    setSelectedLabel(null);
    setPendingRemove(null);
  }, [pendingRemove, labels, updateLabels, journeyRoute, campaignId, playerLabelId]);

  const handleZoomIn = () => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const newScale = Math.min(scale * 1.3, 5);
    const scaleChange = newScale / scale;
    setScale(newScale);
    setTranslate({ x: cx - (cx - translate.x) * scaleChange, y: cy - (cy - translate.y) * scaleChange });
  };

  const handleZoomOut = () => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const newScale = Math.max(scale / 1.3, 0.5);
    const scaleChange = newScale / scale;
    setScale(newScale);
    setTranslate({ x: cx - (cx - translate.x) * scaleChange, y: cy - (cy - translate.y) * scaleChange });
  };

  const handleReset = () => {
    fitToViewport();
  };

  const currentRegion = matchRegion(currentLocation);

  const journeyProgress = activeJourney ? activeJourney.progress : 0;
  const journeyBoxes = Math.floor(journeyProgress / 4);

  const fromLabel = journeyRoute ? labels.find(l => l.id === journeyRoute.fromId) : null;
  const toLabel = journeyRoute ? labels.find(l => l.id === journeyRoute.toId) : null;
  const pendingFrom = pendingRoute ? labels.find(l => l.id === pendingRoute.fromId) : null;
  const pendingTo = pendingRoute ? labels.find(l => l.id === pendingRoute.toId) : null;

  const toolCursor = tool === 'add' ? 'crosshair' : tool === 'move' ? 'grab' : panning ? 'grabbing' : 'grab';

  return (
    <div className="map-overlay" role="dialog" aria-modal="true" aria-label="Ironlands Map" onClick={onClose}>
      <div className="map-panel" onClick={e => e.stopPropagation()}>
        <div className="map-header">
          <span className="map-title">The Ironlands</span>

          <div className="map-toolbar">
            <div className="map-tool-group">
              <div className="map-tool-wrap">
                <button
                  className={`map-tool-btn${tool === 'add' ? ' active' : ''}`}
                  onClick={() => { setTool(t => t === 'add' ? 'none' : 'add'); setAddingAt(null); }}
                >
                  <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <line x1="8" y1="3" x2="8" y2="13" />
                    <line x1="3" y1="8" x2="13" y2="8" />
                  </svg>
                </button>
                <span className="map-tool-tooltip">Add Label</span>
              </div>
              <div className="map-tool-wrap">
                <button
                  className={`map-tool-btn${tool === 'move' ? ' active' : ''}`}
                  onClick={() => setTool(t => t === 'move' ? 'none' : 'move')}
                >
                  <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M8 2 L8 14 M2 8 L14 8 M8 2 L6 4 M8 2 L10 4 M8 14 L6 12 M8 14 L10 12 M2 8 L4 6 M2 8 L4 10 M14 8 L12 6 M14 8 L12 10" />
                  </svg>
                </button>
                <span className="map-tool-tooltip">Move Label</span>
              </div>
              <div className="map-tool-wrap">
                <button
                  className="map-tool-btn"
                  disabled={!selectedLabel}
                  onClick={() => { if (selectedLabel) setPendingRemove(selectedLabel); }}
                >
                  <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <line x1="4" y1="4" x2="12" y2="12" />
                    <line x1="12" y1="4" x2="4" y2="12" />
                  </svg>
                </button>
                <span className="map-tool-tooltip">Remove</span>
              </div>
            </div>
            <div className="map-divider" />
            <button
              className={`map-toggle-btn${showLabels ? ' active' : ''}`}
              onClick={() => setShowLabels(!showLabels)}
            >
              Labels
            </button>
            <div className="map-divider" />
            <div className="map-tool-wrap">
              <button className="map-zoom-btn" onClick={handleZoomIn}>+</button>
              <span className="map-tool-tooltip">Zoom In</span>
            </div>
            <div className="map-tool-wrap">
              <button className="map-zoom-btn" onClick={handleZoomOut}>−</button>
              <span className="map-tool-tooltip">Zoom Out</span>
            </div>
            <div className="map-tool-wrap">
              <button className="map-zoom-btn" onClick={handleReset}>⌂</button>
              <span className="map-tool-tooltip">Reset View</span>
            </div>
          </div>

          <button className="map-close-btn" onClick={onClose}>✕</button>
        </div>

        <div
          className="map-viewport"
          ref={containerRef}
          onWheel={handleWheel}
          onClick={handleViewportClick}
          onPointerDown={handlePanDown}
          onPointerMove={handlePanMove}
          onPointerUp={handlePanUp}
          style={{ cursor: toolCursor }}
        >
          <div
            className="map-transform"
            ref={transformRef}
            style={{
              transform: `translate(${translate.x}px, ${translate.y}px) scale(${scale})`,
              transformOrigin: '0 0',
            }}
          >
            <img
              className="map-image"
              src={showLabels ? '/ironlands-labeled.jpg' : '/ironlands-unlabeled.jpg'}
              alt="Map of the Ironlands"
              draggable={false}
            />

            {fromLabel && toLabel && (
              <JourneyPath
                from={fromLabel}
                to={toLabel}
                journey={activeJourney}
              />
            )}

            {REGIONS.map(region => {
              const isCurrent = currentRegion?.id === region.id;
              return (
                <button
                  key={region.id}
                  className={`map-region-marker${isCurrent ? ' current' : ''}`}
                  style={{ left: `${region.x}%`, top: `${region.y}%` }}
                  title={region.name}
                >
                  {isCurrent && <span className="map-marker-pulse" />}
                  <span className="map-marker-dot" />
                </button>
              );
            })}

            {labels.map(label => {
              const isFrom = journeyRoute?.fromId === label.id;
              const isTo = journeyRoute?.toId === label.id;
              const isSelected = selectedLabel === label.id;
              const isPlayer = label.id === playerLabelId && !isFrom;
              const textScale = Math.max(1, 1 / scale);
              return (
                <div
                  key={label.id}
                  className={
                    `map-label`
                    + (tool === 'move' ? ' movable' : '')
                    + (isSelected ? ' selected' : '')
                    + (isFrom ? ' journey-from' : '')
                    + (isTo ? ' journey-to' : '')
                    + (isPlayer ? ' player-location' : '')
                  }
                  style={{
                    left: `${label.x}%`,
                    top: `${label.y}%`,
                  }}
                  onClick={(e) => handleLabelClick(label.id, e)}
                  onPointerDown={(e) => handleLabelPointerDown(label.id, e)}
                  onPointerMove={handleLabelPointerMove}
                  onPointerUp={handleLabelPointerUp}
                >
                  <span className="map-label-orb" />
                  <span
                    className="map-label-text"
                    style={{ transform: `scale(${textScale})` }}
                  >{label.text}</span>
                </div>
              );
            })}

            {addingAt && (
              <div
                className="map-label-input-wrap"
                style={{
                  left: `${addingAt.x}%`,
                  top: `${addingAt.y}%`,
                  transform: `translate(-50%, -50%) scale(${Math.max(1, 1 / scale)})`,
                }}
                onClick={e => e.stopPropagation()}
              >
                <input
                  ref={addInputRef}
                  className="map-label-input"
                  value={addText}
                  onChange={e => setAddText(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') handleAddConfirm();
                    if (e.key === 'Escape') { setAddingAt(null); setAddText(''); }
                  }}
                  placeholder="Label..."
                />
                <button className="map-label-confirm" onClick={handleAddConfirm} disabled={!addText.trim()}>✓</button>
              </div>
            )}
          </div>
        </div>

        {currentLocation && (
          <div className="map-location-bar">
            <span className="map-location-label">Location:</span>
            <span className="map-location-value">{currentLocation}</span>
          </div>
        )}

        {selectedLabel && !journeyRoute && (
          <div className="map-journey-hint">
            Click another location to set a journey route
          </div>
        )}

        {fromLabel && toLabel && (
          <div className="map-journey-bar">
            <span className="map-journey-route">{fromLabel.text} → {toLabel.text}</span>
            <div className="map-journey-middle">
              {activeJourney ? (
                <span className="map-journey-meta">
                  {activeJourney.name} · <span className="map-journey-rank">{activeJourney.rank}</span>
                </span>
              ) : (
                <span className="map-journey-meta faint">No active journey</span>
              )}
              {activeJourney && (
                <div className="map-journey-track">
                  <div className="map-journey-boxes">
                    {Array.from({ length: 10 }, (_, i) => (
                      <div key={i} className={`map-journey-box${i < journeyBoxes ? ' filled' : ''}`} />
                    ))}
                  </div>
                  <span className="map-journey-progress">{journeyBoxes}/10</span>
                </div>
              )}
            </div>
            <button className="map-journey-clear" onClick={handleClearRoute} title="Clear journey route">Clear</button>
          </div>
        )}

        {pendingRemove && (() => {
          const removeLabel = labels.find(l => l.id === pendingRemove);
          return (
            <div className="journey-modal-backdrop" onClick={() => setPendingRemove(null)}>
              <div className="journey-modal" onClick={e => e.stopPropagation()} style={{ width: 340 }}>
                <div className="journey-modal-header">
                  <div className="journey-modal-title">Remove Location</div>
                  <div className="journey-modal-route">
                    Delete '{removeLabel?.text}'?
                  </div>
                </div>
                <div className="journey-modal-divider" />
                <div className="journey-modal-actions">
                  <button className="journey-modal-cancel" onClick={() => setPendingRemove(null)}>Cancel</button>
                  <button
                    className="journey-modal-confirm"
                    onClick={handleRemoveConfirm}
                    style={{ background: 'var(--red)', borderColor: 'var(--red)' }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {pendingRoute && pendingFrom && pendingTo && (
          <div className="journey-modal-backdrop" onClick={handleJourneyCancel}>
            <div className="journey-modal" onClick={e => e.stopPropagation()}>
              <div className="journey-modal-header">
                <div className="journey-modal-title">Undertake a Journey</div>
                <div className="journey-modal-route">
                  {pendingFrom.text} → {pendingTo.text}
                </div>
              </div>
              <div className="journey-modal-divider" />
              <div className="journey-modal-fields">
                <label className="journey-modal-label">
                  Journey Name
                  <input
                    className="journey-modal-input"
                    value={journeyName}
                    onChange={e => setJourneyName(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') handleJourneyConfirm(); }}
                    placeholder="Optional"
                    autoFocus
                  />
                </label>
                <label className="journey-modal-label">
                  Difficulty
                  <div className="journey-modal-ranks">
                    {RANKS.map(r => (
                      <button
                        key={r}
                        className={`journey-rank-btn${journeyRank === r ? ' active' : ''}`}
                        onClick={() => setJourneyRank(r)}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </label>
              </div>
              <div className="journey-modal-divider" />
              <div className="journey-modal-actions">
                <button className="journey-modal-cancel" onClick={handleJourneyCancel}>Cancel</button>
                <button
                  className="journey-modal-confirm"
                  onClick={handleJourneyConfirm}
                  disabled={creatingJourney}
                >
                  {creatingJourney ? 'Creating…' : 'Begin Journey'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const TICKS_PER_RANK: Record<string, number> = {
  troublesome: 12,
  dangerous: 8,
  formidable: 4,
  extreme: 2,
  epic: 1,
};

function JourneyPath({ from, to, journey }: {
  from: { x: number; y: number }; to: { x: number; y: number };
  journey: ProgressTrack | null;
}) {
  const ticksPerMark = journey ? (TICKS_PER_RANK[journey.rank] ?? 4) : 4;
  const totalTicks = 40;
  const filledTicks = journey ? journey.progress : 0;
  const dotCount = Math.ceil(totalTicks / ticksPerMark);

  const dx = to.x - from.x;
  const dy = to.y - from.y;

  return (
    <>
      {Array.from({ length: dotCount }, (_, i) => {
        const t = (i + 1) / (dotCount + 1);
        const x = from.x + dx * t;
        const y = from.y + dy * t;
        const tickThreshold = (i + 1) * ticksPerMark;
        const filled = filledTicks >= tickThreshold;
        const partial = !filled && filledTicks > i * ticksPerMark;
        return (
          <span
            key={i}
            className={`journey-dot${filled ? ' filled' : partial ? ' partial' : ''}`}
            style={{ left: `${x}%`, top: `${y}%` }}
          />
        );
      })}
      {journey && filledTicks > 0 && (
        <span
          className="journey-marker"
          style={{
            left: `${from.x + dx * Math.min(filledTicks / totalTicks, 1)}%`,
            top: `${from.y + dy * Math.min(filledTicks / totalTicks, 1)}%`,
          }}
        />
      )}
    </>
  );
}
