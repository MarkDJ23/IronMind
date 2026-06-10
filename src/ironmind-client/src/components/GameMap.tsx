import { useState, useRef, useCallback, useEffect } from 'react';
import type { ProgressTrack, MapLabel, RollResult } from '../types/game';
import { createProgressTrack, rollPayThePrice, type JournalTrack } from '../services/api';
import { useMapImage } from '../hooks/useMapImage';
import { MOVE_OUTCOMES } from '../data/moveOutcomes';
import './GameMap.css';

interface JourneyRoute {
  fromId: string;
  toId: string;
}

type Tool = 'none' | 'add' | 'move' | 'remove';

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
  onJourneySubmit?: (rollResult: RollResult, notes: string[]) => void;
  onReachDestination?: (rollResult: RollResult, notes: string[]) => void;
  witsValue?: number;
  characterName?: string;
  momentum?: number;
  momentumMax?: number;
  onMomentumAdd?: (delta: number) => void;
  onSupplyAdd?: (delta: number) => void;
  onMarkProgress?: () => void;
  onLocationChange?: (location: string) => void;
  initialSidebarOpen?: boolean;
}

export function GameMap({ currentLocation, activeJourney, campaignId, journeySuggestion, onClose, onCreateJourney, onClearJourney, onJourneySubmit, onReachDestination, witsValue = 2, characterName, momentum = 2, momentumMax = 10, onMomentumAdd, onSupplyAdd, onMarkProgress, onLocationChange, initialSidebarOpen }: Props) {
  const { mapUrl, loading: mapLoading, upload: uploadMap, remove: removeMap } = useMapImage();
  const [showLabels, setShowLabels] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [fitted, setFitted] = useState(false);
  const [panning, setPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  const [tool, setTool] = useState<Tool>(() => {
    if (journeySuggestion && !loadPlayerLabel(campaignId)) return 'add';
    return 'none';
  });
  const [labels, setLabels] = useState<MapLabel[]>(() => loadLabels(campaignId));
  const [addingAt, setAddingAt] = useState<{ x: number; y: number } | null>(null);
  const [addText, setAddText] = useState('');
  const [movingLabel, setMovingLabel] = useState<string | null>(null);
  const addInputRef = useRef<HTMLInputElement>(null);

  const [selectedLabel, setSelectedLabel] = useState<string | null>(() => {
    if (!loadRoute(campaignId)) {
      const saved = loadPlayerLabel(campaignId);
      if (saved) return saved;
    }
    return null;
  });
  const [journeyRoute, setJourneyRoute] = useState<JourneyRoute | null>(() => loadRoute(campaignId));
  const [playerLabelId, setPlayerLabelId] = useState<string | null>(() => loadPlayerLabel(campaignId));

  const [journeySidebarOpen, setJourneySidebarOpen] = useState(!!initialSidebarOpen && !!activeJourney && !!journeyRoute);

  const [pendingRemove, setPendingRemove] = useState<string | null>(null);
  const [confirmRemoveMap, setConfirmRemoveMap] = useState(false);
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
    const transform = transformRef.current;
    if (!container || !transform) return;
    const vw = container.clientWidth;
    const vh = container.clientHeight;
    const img = transform.querySelector('img') as HTMLImageElement | null;
    let iw: number, ih: number;
    if (img && img.naturalWidth) {
      iw = img.naturalWidth;
      ih = img.naturalHeight;
    } else {
      const blank = transform.querySelector('[data-map-width]') as HTMLElement | null;
      if (!blank) return;
      iw = parseInt(blank.dataset.mapWidth!, 10);
      ih = parseInt(blank.dataset.mapHeight!, 10);
    }
    const s = Math.max(vw / iw, vh / ih);
    const tx = (vw - iw * s) / 2;
    const ty = (vh - ih * s) / 2;
    setScale(s);
    setTranslate({ x: tx, y: ty });
  }, []);

  useEffect(() => {
    if (fitted) return;
    const transform = transformRef.current;
    if (!transform) return;
    const img = transform.querySelector('img') as HTMLImageElement | null;
    if (img) {
      const tryFit = () => {
        if (img.naturalWidth > 0) { fitToViewport(); setFitted(true); }
      };
      tryFit();
      img.addEventListener('load', tryFit);
      return () => img.removeEventListener('load', tryFit);
    }
    if (transform.querySelector('[data-map-width]')) {
      fitToViewport();
      setFitted(true);
    }
  }, [fitted, fitToViewport, mapUrl, mapLoading]);

  useEffect(() => { setFitted(false); }, [mapUrl]);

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
    if (tool === 'add' && journeySuggestion && playerLabelId && labelId !== playerLabelId) {
      const to = labels.find(l => l.id === labelId);
      if (to) {
        setPendingRoute({ fromId: playerLabelId, toId: labelId });
        setJourneyName(`Journey to ${to.text}`);
        setJourneyRank(journeySuggestion.rank);
        setTool('none');
      }
      return;
    }
    if (tool === 'none') {
      if (!selectedLabel) {
        setSelectedLabel(labelId);
      } else if (selectedLabel === labelId) {
        setSelectedLabel(null);
      } else {
        const from = labels.find(l => l.id === selectedLabel);
        const to = labels.find(l => l.id === labelId);
        const fromName = (!playerLabelId || playerLabelId !== selectedLabel) ? 'Wilds' : (from?.text ?? '?');
        setPendingRoute({ fromId: selectedLabel, toId: labelId });
        setJourneyName(journeySuggestion && to ? `Journey to ${to.text}` : to ? `${fromName} → ${to.text}` : '');
        setJourneyRank(journeySuggestion?.rank ?? 'dangerous');
        setSelectedLabel(null);
      }
    }
  }, [tool, labels, selectedLabel, playerLabelId, journeySuggestion]);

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

  const [confirmAbandon, setConfirmAbandon] = useState(false);

  const doClearRoute = useCallback(() => {
    if (journeyRoute) {
      const progress = activeJourney?.progress ?? 0;
      const boxes = Math.floor(progress / 4);
      if (boxes >= 10) {
        setPlayerLabelId(journeyRoute.toId);
        savePlayerLabel(campaignId, journeyRoute.toId);
      } else if (progress === 0) {
        setPlayerLabelId(journeyRoute.fromId);
        savePlayerLabel(campaignId, journeyRoute.fromId);
      } else {
        setPlayerLabelId(null);
        savePlayerLabel(campaignId, null);
      }
    }
    setJourneyRoute(null);
    saveRoute(campaignId, null);
    setSelectedLabel(null);
    setConfirmAbandon(false);
    onClearJourney?.();
  }, [campaignId, journeyRoute, activeJourney, onClearJourney]);

  const handleClearRoute = useCallback(() => {
    const progress = activeJourney?.progress ?? 0;
    if (progress > 0 && Math.floor(progress / 4) < 10) {
      setConfirmAbandon(true);
    } else {
      doClearRoute();
    }
  }, [activeJourney, doClearRoute]);

  const handleJourneyConfirm = useCallback(async () => {
    if (!pendingRoute || !onCreateJourney) return;
    const from = labels.find(l => l.id === pendingRoute.fromId);
    const to = labels.find(l => l.id === pendingRoute.toId);
    const fromName = (!playerLabelId || playerLabelId !== pendingRoute.fromId) ? 'Wilds' : (from?.text ?? '?');
    const name = journeyName.trim() || `${fromName} → ${to?.text ?? '?'}`;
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
      setJourneySidebarOpen(true);
    } finally {
      setCreatingJourney(false);
    }
  }, [pendingRoute, journeyName, journeyRank, campaignId, labels, playerLabelId, onCreateJourney]);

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

  const journeyProgress = activeJourney ? activeJourney.progress : 0;
  const journeyBoxes = Math.floor(journeyProgress / 4);

  const fromLabel = journeyRoute ? labels.find(l => l.id === journeyRoute.fromId) : null;
  const toLabel = journeyRoute ? labels.find(l => l.id === journeyRoute.toId) : null;
  const pendingFrom = pendingRoute ? labels.find(l => l.id === pendingRoute.fromId) : null;
  const pendingTo = pendingRoute ? labels.find(l => l.id === pendingRoute.toId) : null;

  const toolCursor = tool === 'add' ? 'crosshair' : tool === 'move' ? 'grab' : panning ? 'grabbing' : 'grab';

  return (
    <div className="map-overlay" role="dialog" aria-modal="true" aria-label="Map" onClick={onClose}>
      <div className="map-panel" onClick={e => e.stopPropagation()}>
        <div className="map-header">
          <span className="map-title">Map</span>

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
            {!mapUrl && (
              <button
                className={`map-toggle-btn${showGrid ? ' active' : ''}`}
                onClick={() => setShowGrid(!showGrid)}
              >
                Grid
              </button>
            )}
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
            <div className="map-divider" />
            <div className="map-tool-wrap">
              <label className="map-tool-btn" htmlFor="map-file-input">
                <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 10V3M8 3L5 6M8 3L11 6" />
                  <path d="M3 11v2h10v-2" />
                </svg>
              </label>
              <span className="map-tool-tooltip">{mapUrl ? 'Change Map' : 'Upload Map'}</span>
            </div>
            {mapUrl && (
              <div className="map-tool-wrap">
                <button className="map-tool-btn" onClick={() => setConfirmRemoveMap(true)}>
                  <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <line x1="4" y1="4" x2="12" y2="12" />
                    <line x1="12" y1="4" x2="4" y2="12" />
                  </svg>
                </button>
                <span className="map-tool-tooltip">Remove Map</span>
              </div>
            )}
          </div>

          <button className="map-close-btn" onClick={onClose}>✕</button>
          <input
            id="map-file-input"
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={e => {
              const file = e.target.files?.[0];
              if (file) uploadMap(file);
              e.target.value = '';
            }}
          />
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
            {mapUrl ? (
              <img
                className="map-image"
                src={mapUrl}
                alt="Campaign Map"
                draggable={false}
              />
            ) : !mapLoading ? (
              <div className={`map-blank-parchment${showGrid ? ' show-grid' : ''}`} data-map-width="1600" data-map-height="1000" />
            ) : null}

            {fromLabel && toLabel && (
              <JourneyPath
                from={fromLabel}
                to={toLabel}
                journey={activeJourney}
                characterName={characterName}
              />
            )}

            {labels.map(label => {
              const isFrom = journeyRoute?.fromId === label.id;
              const isTo = journeyRoute?.toId === label.id;
              const isSelected = selectedLabel === label.id;
              const journeyInProgress = activeJourney && journeyRoute;
              const atStart = journeyInProgress && journeyProgress === 0;
              const atEnd = journeyInProgress && Math.floor(journeyProgress / 4) >= 10;
              const isPlayer = journeyInProgress
                ? (isFrom && atStart) || (isTo && atEnd)
                : label.id === playerLabelId;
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
                    + (!showLabels ? ' labels-hidden' : '')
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
                  <span className="map-label-orb" title={isPlayer && characterName ? characterName : undefined} />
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

        {selectedLabel && !journeyRoute && (() => {
          const selLabel = labels.find(l => l.id === selectedLabel);
          return (
            <div className="map-journey-hint">
              Click another location to set a journey route
              {selLabel && onLocationChange && (
                <button className="map-set-location-btn" onClick={() => { onLocationChange(selLabel.text); setPlayerLabelId(selLabel.id); savePlayerLabel(campaignId, selLabel.id); setSelectedLabel(null); }}>
                  Set as Current Location
                </button>
              )}
            </div>
          );
        })()}

        {fromLabel && toLabel && (
          <div className="map-journey-bar">
            <span className="map-journey-route">{fromLabel.text} → {toLabel.text}</span>
            <div className="map-journey-middle">
              {activeJourney ? (
                <>
                  <span className="map-journey-meta">
                    {activeJourney.name} · <span className="map-journey-rank">{activeJourney.rank}</span>
                  </span>
                  <div className="map-journey-track">
                    <div className="map-journey-boxes">
                      {Array.from({ length: 10 }, (_, i) => (
                        <div key={i} className={`map-journey-box${i < journeyBoxes ? ' filled' : ''}`} />
                      ))}
                    </div>
                    <span className="map-journey-progress">{journeyBoxes}/10</span>
                  </div>
                </>
              ) : (
                <span className="map-journey-meta faint">No active journey</span>
              )}
            </div>
            {activeJourney && onMarkProgress && (
              <button className="map-journey-mark" onClick={onMarkProgress} title="Mark progress">Mark</button>
            )}
            {activeJourney && onJourneySubmit && (
              <button className="map-journey-roll" onClick={() => setJourneySidebarOpen(o => !o)} title="Undertake a Journey">Journey</button>
            )}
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

        {confirmRemoveMap && (
          <div className="journey-modal-backdrop" onClick={() => setConfirmRemoveMap(false)}>
            <div className="journey-modal" onClick={e => e.stopPropagation()} style={{ width: 340 }}>
              <div className="journey-modal-header">
                <div className="journey-modal-title">Remove Map</div>
                <div className="journey-modal-route">
                  Revert to the blank parchment map? Labels will be kept.
                </div>
              </div>
              <div className="journey-modal-divider" />
              <div className="journey-modal-actions">
                <button className="journey-modal-cancel" onClick={() => setConfirmRemoveMap(false)}>Cancel</button>
                <button
                  className="journey-modal-confirm"
                  onClick={() => { removeMap(); setConfirmRemoveMap(false); }}
                  style={{ background: 'var(--red)', borderColor: 'var(--red)' }}
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        )}

        {confirmAbandon && (
          <div className="journey-modal-backdrop" onClick={() => setConfirmAbandon(false)}>
            <div className="journey-modal" onClick={e => e.stopPropagation()} style={{ width: 340 }}>
              <div className="journey-modal-header">
                <div className="journey-modal-title">Abandon Journey</div>
                <div className="journey-modal-route">
                  Progress will be lost. You'll be stranded in the wilds.
                </div>
              </div>
              <div className="journey-modal-divider" />
              <div className="journey-modal-actions">
                <button className="journey-modal-cancel" onClick={() => setConfirmAbandon(false)}>Cancel</button>
                <button
                  className="journey-modal-confirm"
                  onClick={doClearRoute}
                  style={{ background: 'var(--red)', borderColor: 'var(--red)' }}
                >
                  Abandon
                </button>
              </div>
            </div>
          </div>
        )}

        {pendingRoute && pendingFrom && pendingTo && (
          <div className="journey-modal-backdrop" onClick={handleJourneyCancel}>
            <div className="journey-modal" onClick={e => e.stopPropagation()}>
              <div className="journey-modal-header">
                <div className="journey-modal-title">Undertake a Journey</div>
                <div className="journey-modal-route">
                  {(!playerLabelId || playerLabelId !== pendingRoute.fromId) ? 'Wilds' : pendingFrom.text} → {pendingTo.text}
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

        {journeySidebarOpen && activeJourney && onJourneySubmit && (
          <JourneySidebar
            journey={activeJourney}
            witsValue={witsValue}
            momentum={momentum}
            momentumMax={momentumMax}
            onMomentumAdd={onMomentumAdd}
            onSupplyAdd={onSupplyAdd}
            onSubmit={(rollResult, notes) => {
              onJourneySubmit(rollResult, notes);
              setJourneySidebarOpen(false);
              onClose();
            }}
            onReachDestination={onReachDestination ? (rollResult, notes) => {
              if (rollResult.outcome !== 'miss' && journeyRoute) {
                setPlayerLabelId(journeyRoute.toId);
                savePlayerLabel(campaignId, journeyRoute.toId);
                setJourneyRoute(null);
                saveRoute(campaignId, null);
                onClearJourney?.();
              }
              onReachDestination(rollResult, notes);
              setJourneySidebarOpen(false);
              onClose();
            } : undefined}
            onClose={() => setJourneySidebarOpen(false)}
          />
        )}
      </div>
    </div>
  );
}

const OUTCOME_LABELS: Record<string, string> = {
  strong_hit: 'Strong Hit',
  weak_hit: 'Weak Hit',
  miss: 'Miss',
};

const OUTCOME_COLORS: Record<string, string> = {
  strong_hit: '#4caf50',
  weak_hit: '#ff9800',
  miss: '#f44336',
};

function JourneySidebar({ journey, witsValue, momentum, momentumMax: _momentumMax, onMomentumAdd, onSupplyAdd, onSubmit, onReachDestination, onClose }: {
  journey: ProgressTrack;
  witsValue: number;
  momentum: number;
  momentumMax: number;
  onMomentumAdd?: (delta: number) => void;
  onSupplyAdd?: (delta: number) => void;
  onSubmit: (rollResult: RollResult, notes: string[]) => void;
  onReachDestination?: (rollResult: RollResult, notes: string[]) => void;
  onClose: () => void;
}) {
  const [adds, setAdds] = useState(0);
  const [rolled, setRolled] = useState(false);
  const [actionDie, setActionDie] = useState(0);
  const [challenge1, setChallenge1] = useState(0);
  const [challenge2, setChallenge2] = useState(0);
  const [notes, setNotes] = useState<string[]>([]);
  const [momentumTaken, setMomentumTaken] = useState(false);
  const [supplyTaken, setSupplyTaken] = useState(false);
  const [burnedMomentum, setBurnedMomentum] = useState<number | null>(null);
  const [ptpResult, setPtpResult] = useState<string | null>(null);
  const [ptpRolling, setPtpRolling] = useState(false);

  const [rollLog, setRollLog] = useState<string[]>([]);

  const [rydRolled, setRydRolled] = useState(false);
  const [rydC1, setRydC1] = useState(0);
  const [rydC2, setRydC2] = useState(0);
  const [rydNotes, setRydNotes] = useState<string[]>([]);
  const [rydMomentumTaken, setRydMomentumTaken] = useState(false);
  const [rydPtpResult, setRydPtpResult] = useState<string | null>(null);
  const [rydPtpRolling, setRydPtpRolling] = useState(false);

  const statValue = witsValue;
  const bonus = adds;
  const actionScore = Math.min(10, actionDie + statValue + bonus);

  const resolveOutcome = (score: number, c1: number, c2: number) => {
    const beats0 = score > c1;
    const beats1 = score > c2;
    return beats0 && beats1 ? 'strong_hit' as const : !beats0 && !beats1 ? 'miss' as const : 'weak_hit' as const;
  };

  const rawOutcome = rolled ? resolveOutcome(actionScore, challenge1, challenge2) : null;
  const burned = burnedMomentum !== null;
  const currentOutcome = burned ? resolveOutcome(burnedMomentum!, challenge1, challenge2) : rawOutcome;
  const isMatch = challenge1 === challenge2;

  const canBurn = rolled && !burned && momentum > 0 && rawOutcome !== 'strong_hit' && (() => {
    const burnedResult = resolveOutcome(momentum, challenge1, challenge2);
    if (rawOutcome === 'miss' && (burnedResult === 'weak_hit' || burnedResult === 'strong_hit')) return true;
    if (rawOutcome === 'weak_hit' && burnedResult === 'strong_hit') return true;
    return false;
  })();

  const handleRoll = () => {
    if (rolled && currentOutcome) {
      const prev = `Waypoint: ${currentOutcome.replace('_', ' ')}${notes.length ? ' — ' + notes.join(', ') : ''}`;
      setRollLog(log => [...log, prev]);
    }
    setActionDie(Math.ceil(Math.random() * 6));
    setChallenge1(Math.ceil(Math.random() * 10));
    setChallenge2(Math.ceil(Math.random() * 10));
    setRolled(true);
    setNotes([]);
    setMomentumTaken(false);
    setSupplyTaken(false);
    setBurnedMomentum(null);
    setPtpResult(null);
    setPtpRolling(false);
  };

  const handleSubmit = () => {
    if (!currentOutcome) return;
    const allNotes = [...rollLog, ...notes];
    allNotes.push(`Journey progress: ${Math.floor(journey.progress / 4)}/10`);
    onSubmit({
      actionDie,
      challengeDice: [challenge1, challenge2],
      statValue,
      bonus,
      outcome: currentOutcome,
      isMatch,
    }, allNotes);
  };

  const desc = currentOutcome ? MOVE_OUTCOMES.get('undertake a journey')?.[currentOutcome] ?? '' : '';

  const boxes = Math.floor(journey.progress / 4);

  const rydProgressScore = boxes;
  const rydOutcome = rydRolled ? resolveOutcome(rydProgressScore, rydC1, rydC2) : null;
  const rydIsMatch = rydC1 === rydC2;
  const rydDesc = rydOutcome ? MOVE_OUTCOMES.get('reach your destination')?.[rydOutcome] ?? '' : '';

  const handleRydRoll = () => {
    setRydC1(Math.ceil(Math.random() * 10));
    setRydC2(Math.ceil(Math.random() * 10));
    setRydRolled(true);
    setRydNotes([]);
    setRydMomentumTaken(false);
    setRydPtpResult(null);
    setRydPtpRolling(false);
  };

  const handleRydSubmit = () => {
    if (!rydOutcome || !onReachDestination) return;
    onReachDestination({
      actionDie: 0,
      challengeDice: [rydC1, rydC2],
      statValue: rydProgressScore,
      bonus: 0,
      outcome: rydOutcome,
      isMatch: rydIsMatch,
    }, rydNotes);
  };

  return (
    <div className="journey-sidebar">
      <div className="journey-sidebar__header">
        <span className="journey-sidebar__title">Undertake a Journey</span>
        <button className="journey-sidebar__close" onClick={onClose}>✕</button>
      </div>

      <div className="journey-sidebar__info">
        <span className="journey-sidebar__name">{journey.name}</span>
        <span className="journey-sidebar__rank">{journey.rank} · {boxes}/10</span>
      </div>

      <div className="journey-sidebar__stat">
        <span className="journey-sidebar__stat-label">Wits</span>
        <span className="journey-sidebar__stat-value">{witsValue}</span>
      </div>

      <div className="journey-sidebar__adds">
        <span>Adds</span>
        <button className="journey-sidebar__adds-btn" onClick={() => setAdds(a => Math.max(0, a - 1))} disabled={adds <= 0}>-</button>
        <span className="journey-sidebar__adds-value">{adds}</span>
        <button className="journey-sidebar__adds-btn" onClick={() => setAdds(a => a + 1)}>+</button>
      </div>

      {!rolled ? (
        <button className="journey-sidebar__roll-btn" onClick={handleRoll}>Roll +Wits</button>
      ) : currentOutcome && (
        <div className="journey-sidebar__result">
          <div className="journey-sidebar__dice">
            <div className="journey-sidebar__action-die">
              <span className="journey-sidebar__die-label">Action</span>
              <span className="journey-sidebar__die-value">{actionDie}</span>
              <span className="journey-sidebar__die-total">= {actionScore}</span>
            </div>
            <span className="journey-sidebar__vs">vs</span>
            <div className="journey-sidebar__challenge-dice">
              <span className="journey-sidebar__c-die">{challenge1}</span>
              <span className="journey-sidebar__c-die">{challenge2}</span>
            </div>
          </div>

          <div className="journey-sidebar__outcome" style={{ color: OUTCOME_COLORS[currentOutcome] }}>
            {OUTCOME_LABELS[currentOutcome]}
            {isMatch && <span className="journey-sidebar__match"> Match!</span>}
          </div>

          {burned && (
            <div className="journey-sidebar__burned">Burned momentum ({burnedMomentum})</div>
          )}

          <div className="journey-sidebar__desc">{desc.split(/(\bTake \+\d+ momentum\b)|(suffer -\d+ supply)|(Pay the Price)/i).map((part, i) => {
            if (!part) return null;
            const momMatch = part.match(/^Take \+(\d+) momentum$/);
            if (momMatch) {
              const amount = parseInt(momMatch[1], 10);
              return (
                <button key={i} className="irc-ptp-link" disabled={momentumTaken} onClick={() => {
                  if (!momentumTaken) {
                    onMomentumAdd?.(amount);
                    setMomentumTaken(true);
                    setNotes(prev => [...prev, `Took: +${amount} momentum`]);
                  }
                }}>
                  {momentumTaken ? `Took +${amount} momentum` : `Take +${amount} momentum`}
                </button>
              );
            }
            const supMatch = part.match(/^suffer -(\d+) supply$/i);
            if (supMatch) {
              const amount = parseInt(supMatch[1], 10);
              return (
                <button key={i} className="irc-ptp-link" disabled={supplyTaken} onClick={() => {
                  if (!supplyTaken) {
                    onSupplyAdd?.(-amount);
                    setSupplyTaken(true);
                    setNotes(prev => [...prev, `Suffered: -${amount} supply`]);
                  }
                }}>
                  {supplyTaken ? `Suffered -${amount} supply` : `Suffer -${amount} supply`}
                </button>
              );
            }
            if (/^Pay the Price$/i.test(part)) {
              return (
                <button key={i} className="irc-ptp-link" disabled={ptpRolling || !!ptpResult} onClick={async () => {
                  setPtpRolling(true);
                  try {
                    const result = await rollPayThePrice();
                    setPtpResult(result);
                    setNotes(prev => {
                      const filtered = prev.filter(n => !n.startsWith('Pay the Price:'));
                      return [...filtered, `Pay the Price: ${result}`];
                    });
                  } catch {
                    setPtpResult('Failed to roll');
                  } finally {
                    setPtpRolling(false);
                  }
                }}>
                  Pay the Price
                </button>
              );
            }
            return <span key={i}>{part}</span>;
          })}</div>

          {ptpResult && (
            <div className="journey-sidebar__ptp-result">{ptpResult}</div>
          )}

          <div className="journey-sidebar__actions">
            <button className="journey-sidebar__reroll" onClick={handleRoll}>Re-Roll</button>
            {canBurn && (
              <button className="journey-sidebar__burn" onClick={() => {
                setBurnedMomentum(momentum);
                onMomentumAdd?.(-(momentum - 2));
                setNotes(prev => [...prev, `Burned momentum (${momentum})`]);
              }}>
                Burn ({momentum})
              </button>
            )}
            <button className="journey-sidebar__submit" onClick={handleSubmit}>Submit</button>
          </div>
        </div>
      )}

      {onReachDestination && boxes > 0 && (
        <>
          <div className="journey-sidebar__divider" />
          <div className="journey-sidebar__header">
            <span className="journey-sidebar__title">Reach Your Destination</span>
          </div>

          <div className="journey-sidebar__stat">
            <span className="journey-sidebar__stat-label">Progress</span>
            <span className="journey-sidebar__stat-value">{rydProgressScore}</span>
          </div>

          {!rydRolled ? (
            <button className="journey-sidebar__roll-btn" onClick={handleRydRoll}>Roll Progress</button>
          ) : rydOutcome && (
            <div className="journey-sidebar__result">
              <div className="journey-sidebar__dice">
                <div className="journey-sidebar__action-die">
                  <span className="journey-sidebar__die-label">Progress</span>
                  <span className="journey-sidebar__die-value">{rydProgressScore}</span>
                </div>
                <span className="journey-sidebar__vs">vs</span>
                <div className="journey-sidebar__challenge-dice">
                  <span className="journey-sidebar__c-die">{rydC1}</span>
                  <span className="journey-sidebar__c-die">{rydC2}</span>
                </div>
              </div>

              <div className="journey-sidebar__outcome" style={{ color: OUTCOME_COLORS[rydOutcome] }}>
                {OUTCOME_LABELS[rydOutcome]}
                {rydIsMatch && <span className="journey-sidebar__match"> Match!</span>}
              </div>

              <div className="journey-sidebar__desc">{rydDesc.split(/(\bTake \+\d+ momentum\b)|(Pay the Price)/i).map((part, i) => {
                if (!part) return null;
                const momMatch = part.match(/^Take \+(\d+) momentum$/);
                if (momMatch) {
                  const amount = parseInt(momMatch[1], 10);
                  return (
                    <button key={i} className="irc-ptp-link" disabled={rydMomentumTaken} onClick={() => {
                      if (!rydMomentumTaken) {
                        onMomentumAdd?.(amount);
                        setRydMomentumTaken(true);
                        setRydNotes(prev => [...prev, `Took: +${amount} momentum`]);
                      }
                    }}>
                      {rydMomentumTaken ? `Took +${amount} momentum` : `Take +${amount} momentum`}
                    </button>
                  );
                }
                if (/^Pay the Price$/i.test(part)) {
                  return (
                    <button key={i} className="irc-ptp-link" disabled={rydPtpRolling || !!rydPtpResult} onClick={async () => {
                      setRydPtpRolling(true);
                      try {
                        const result = await rollPayThePrice();
                        setRydPtpResult(result);
                        setRydNotes(prev => {
                          const filtered = prev.filter(n => !n.startsWith('Pay the Price:'));
                          return [...filtered, `Pay the Price: ${result}`];
                        });
                      } catch {
                        setRydPtpResult('Failed to roll');
                      } finally {
                        setRydPtpRolling(false);
                      }
                    }}>
                      Pay the Price
                    </button>
                  );
                }
                return <span key={i}>{part}</span>;
              })}</div>

              {rydPtpResult && (
                <div className="journey-sidebar__ptp-result">{rydPtpResult}</div>
              )}

              <div className="journey-sidebar__actions">
                <button className="journey-sidebar__reroll" onClick={handleRydRoll}>Re-Roll</button>
                <button className="journey-sidebar__submit" onClick={handleRydSubmit}>Submit</button>
              </div>
            </div>
          )}
        </>
      )}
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

function JourneyPath({ from, to, journey, characterName }: {
  from: { x: number; y: number }; to: { x: number; y: number };
  journey: ProgressTrack | null;
  characterName?: string;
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
      {journey && (() => {
        const filledDots = Math.min(Math.floor(filledTicks / ticksPerMark), dotCount);
        const markerT = filledDots >= dotCount ? 1 : filledDots / (dotCount + 1);
        return (
          <span
            className="journey-marker"
            style={{
              left: `${from.x + dx * markerT}%`,
              top: `${from.y + dy * markerT}%`,
            }}
            title={characterName}
          />
        );
      })()}
    </>
  );
}
