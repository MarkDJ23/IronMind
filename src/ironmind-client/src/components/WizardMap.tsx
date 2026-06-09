import { useState, useRef, useCallback, useEffect } from 'react';
import type { MapLabel } from '../types/game';
import { useMapImage } from '../hooks/useMapImage';
import './GameMap.css';
import './WizardMap.css';

interface Props {
  labels: MapLabel[];
  startingLabelId: string | null;
  onLabelsChange: (labels: MapLabel[]) => void;
  onStartingLabelChange: (labelId: string | null) => void;
}

type Tool = 'none' | 'add' | 'move' | 'remove';

let nextId = 0;

export function WizardMap({ labels, startingLabelId, onLabelsChange, onStartingLabelChange }: Props) {
  const { mapUrl, upload: uploadMap, remove: removeMap } = useMapImage();
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [panning, setPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [userInteracted, setUserInteracted] = useState(false);
  const [tool, setTool] = useState<Tool>('none');
  const [showGrid, setShowGrid] = useState(true);
  const [addingAt, setAddingAt] = useState<{ x: number; y: number } | null>(null);
  const [addText, setAddText] = useState('');
  const [movingLabel, setMovingLabel] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const transformRef = useRef<HTMLDivElement>(null);
  const addInputRef = useRef<HTMLInputElement>(null);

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
    setScale(s);
    setTranslate({ x: (vw - iw * s) / 2, y: (vh - ih * s) / 2 });
  }, []);

  const userInteractedRef = useRef(false);
  useEffect(() => { userInteractedRef.current = userInteracted; }, [userInteracted]);

  useEffect(() => {
    const container = containerRef.current;
    const transform = transformRef.current;
    if (!transform || !container) return;
    const img = transform.querySelector('img') as HTMLImageElement | null;
    if (img) {
      const tryFit = () => {
        if (!userInteractedRef.current && img.naturalWidth > 0) fitToViewport();
      };
      tryFit();
      img.addEventListener('load', tryFit);
      const ro = new ResizeObserver(tryFit);
      ro.observe(container);
      return () => { img.removeEventListener('load', tryFit); ro.disconnect(); };
    }
    if (transform.querySelector('[data-map-width]')) {
      if (!userInteractedRef.current) fitToViewport();
      const ro = new ResizeObserver(() => { if (!userInteractedRef.current) fitToViewport(); });
      ro.observe(container);
      return () => ro.disconnect();
    }
  }, [fitToViewport, mapUrl]);

  const scaleRef = useRef(scale);
  const translateRef = useRef(translate);
  useEffect(() => { scaleRef.current = scale; }, [scale]);
  useEffect(() => { translateRef.current = translate; }, [translate]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = container.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      const s = scaleRef.current;
      const t = translateRef.current;
      const newScale = Math.min(Math.max(s * delta, 0.5), 5);
      const sc = newScale / s;
      setUserInteracted(true);
      setScale(newScale);
      setTranslate({ x: mouseX - (mouseX - t.x) * sc, y: mouseY - (mouseY - t.y) * sc });
    };
    container.addEventListener('wheel', onWheel, { passive: false });
    return () => container.removeEventListener('wheel', onWheel);
  }, []);

  const clientToPercent = useCallback((clientX: number, clientY: number) => {
    const el = transformRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return { x: ((clientX - rect.left) / rect.width) * 100, y: ((clientY - rect.top) / rect.height) * 100 };
  }, []);

  const handlePanDown = useCallback((e: React.PointerEvent) => {
    if (e.button === 1 || (tool === 'none' && e.button === 0)) {
      e.preventDefault();
      setUserInteracted(true);
      setPanning(true);
      setPanStart({ x: e.clientX - translate.x, y: e.clientY - translate.y });
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
  }, [tool, translate]);

  const handlePanMove = useCallback((e: React.PointerEvent) => {
    if (!panning) return;
    setTranslate({ x: e.clientX - panStart.x, y: e.clientY - panStart.y });
  }, [panning, panStart]);

  const handlePanUp = useCallback(() => { setPanning(false); }, []);

  const handleViewportClick = useCallback((e: React.MouseEvent) => {
    if (tool === 'add') {
      const pos = clientToPercent(e.clientX, e.clientY);
      if (pos) { setAddingAt(pos); setAddText(''); }
    }
  }, [tool, clientToPercent]);

  const handleAddConfirm = useCallback(() => {
    if (!addingAt || !addText.trim()) return;
    const newLabel: MapLabel = {
      id: `label-${Date.now()}-${nextId++}`,
      text: addText.trim(),
      x: addingAt.x,
      y: addingAt.y,
    };
    onLabelsChange([...labels, newLabel]);
    setAddingAt(null);
    setAddText('');
    setTool('none');
  }, [addingAt, addText, labels, onLabelsChange]);

  const handleLabelClick = useCallback((labelId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (tool === 'remove') {
      onLabelsChange(labels.filter(l => l.id !== labelId));
      if (startingLabelId === labelId) onStartingLabelChange(null);
      return;
    }
    if (tool === 'none') {
      onStartingLabelChange(startingLabelId === labelId ? null : labelId);
    }
  }, [tool, labels, startingLabelId, onLabelsChange, onStartingLabelChange]);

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
      onLabelsChange(labels.map(l => l.id === movingLabel ? { ...l, x: pos.x, y: pos.y } : l));
    }
  }, [movingLabel, clientToPercent, labels, onLabelsChange]);

  const handleLabelPointerUp = useCallback(() => { setMovingLabel(null); }, []);

  const handleZoomIn = () => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const cx = rect.width / 2, cy = rect.height / 2;
    const newScale = Math.min(scale * 1.3, 5);
    const sc = newScale / scale;
    setScale(newScale);
    setTranslate({ x: cx - (cx - translate.x) * sc, y: cy - (cy - translate.y) * sc });
  };

  const handleZoomOut = () => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const cx = rect.width / 2, cy = rect.height / 2;
    const newScale = Math.max(scale / 1.3, 0.5);
    const sc = newScale / scale;
    setScale(newScale);
    setTranslate({ x: cx - (cx - translate.x) * sc, y: cy - (cy - translate.y) * sc });
  };

  const startLabel = labels.find(l => l.id === startingLabelId);
  const toolCursor = tool === 'add' ? 'crosshair' : tool === 'remove' ? 'pointer' : tool === 'move' ? 'grab' : panning ? 'grabbing' : 'grab';

  return (
    <div className="wm">
      <div className="wm-toolbar">
        <div className="wm-tool-group">
          <div className="map-tool-wrap">
            <button className={`map-tool-btn${tool === 'add' ? ' active' : ''}`} onClick={() => { setTool(t => t === 'add' ? 'none' : 'add'); setAddingAt(null); }}>
              <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <line x1="8" y1="3" x2="8" y2="13" /><line x1="3" y1="8" x2="13" y2="8" />
              </svg>
            </button>
            <span className="map-tool-tooltip">Add Location</span>
          </div>
          <div className="map-tool-wrap">
            <button className={`map-tool-btn${tool === 'move' ? ' active' : ''}`} onClick={() => setTool(t => t === 'move' ? 'none' : 'move')}>
              <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 2 L8 14 M2 8 L14 8 M8 2 L6 4 M8 2 L10 4 M8 14 L6 12 M8 14 L10 12 M2 8 L4 6 M2 8 L4 10 M14 8 L12 6 M14 8 L12 10" />
              </svg>
            </button>
            <span className="map-tool-tooltip">Move Location</span>
          </div>
          <div className="map-tool-wrap">
            <button className={`map-tool-btn${tool === 'remove' ? ' active' : ''}`} onClick={() => setTool(t => t === 'remove' ? 'none' : 'remove')}>
              <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <line x1="4" y1="4" x2="12" y2="12" /><line x1="12" y1="4" x2="4" y2="12" />
              </svg>
            </button>
            <span className="map-tool-tooltip">Remove Location</span>
          </div>
        </div>
        <div className="wm-divider" />
        <div className="map-tool-wrap">
          <button className="map-tool-btn" onClick={handleZoomIn}>
            <span style={{ fontSize: 'var(--text-md)', fontWeight: 700, lineHeight: 1 }}>+</span>
          </button>
          <span className="map-tool-tooltip">Zoom In</span>
        </div>
        <div className="map-tool-wrap">
          <button className="map-tool-btn" onClick={handleZoomOut}>
            <span style={{ fontSize: 'var(--text-md)', fontWeight: 700, lineHeight: 1 }}>−</span>
          </button>
          <span className="map-tool-tooltip">Zoom Out</span>
        </div>
        <div className="map-tool-wrap">
          <button className="map-tool-btn" onClick={fitToViewport}>
            <span style={{ fontSize: 'var(--text-md)', fontWeight: 700, lineHeight: 1 }}>⌂</span>
          </button>
          <span className="map-tool-tooltip">Reset View</span>
        </div>
        {!mapUrl && (
          <button
            className={`map-toggle-btn${showGrid ? ' active' : ''}`}
            onClick={() => setShowGrid(!showGrid)}
          >
            Grid
          </button>
        )}
        <div className="wm-divider" />
        <div className="map-tool-wrap">
          <label className="map-tool-btn" htmlFor="wm-file-input">
            <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 10V3M8 3L5 6M8 3L11 6" />
              <path d="M3 11v2h10v-2" />
            </svg>
          </label>
          <span className="map-tool-tooltip">{mapUrl ? 'Change Map' : 'Upload Map'}</span>
        </div>
        {mapUrl && (
          <div className="map-tool-wrap">
            <button className="map-tool-btn" onClick={removeMap}>
              <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <line x1="4" y1="4" x2="12" y2="12" />
                <line x1="12" y1="4" x2="4" y2="12" />
              </svg>
            </button>
            <span className="map-tool-tooltip">Remove Map</span>
          </div>
        )}
        <input
          id="wm-file-input"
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
        className="wm-viewport"
        ref={containerRef}
        onClick={handleViewportClick}
        onPointerDown={handlePanDown}
        onPointerMove={handlePanMove}
        onPointerUp={handlePanUp}
        onContextMenu={e => e.preventDefault()}
        style={{ cursor: toolCursor }}
      >
        <div
          className="map-transform"
          ref={transformRef}
          style={{ transform: `translate(${translate.x}px, ${translate.y}px) scale(${scale})`, transformOrigin: '0 0' }}
        >
          {mapUrl ? (
            <img className="map-image" src={mapUrl} alt="Campaign Map" draggable={false} />
          ) : (
            <div className={`map-blank-parchment${showGrid ? ' show-grid' : ''}`} data-map-width="1600" data-map-height="1000" />
          )}

          {labels.map(label => {
            const isStart = label.id === startingLabelId;
            const textScale = Math.max(1, 1 / scale);
            return (
              <div
                key={label.id}
                className={
                  `map-label`
                  + (tool === 'remove' ? ' removable' : '')
                  + (tool === 'move' ? ' movable' : '')
                  + (isStart ? ' player-location' : '')
                }
                style={{ left: `${label.x}%`, top: `${label.y}%` }}
                onClick={e => handleLabelClick(label.id, e)}
                onPointerDown={e => handleLabelPointerDown(label.id, e)}
                onPointerMove={handleLabelPointerMove}
                onPointerUp={handleLabelPointerUp}
              >
                <span className="map-label-orb" />
                <span className="map-label-text" style={{ transform: `scale(${textScale})` }}>{label.text}</span>
              </div>
            );
          })}

          {addingAt && (() => {
            const inputScale = Math.max(1, 1 / scale);
            return (
              <div
                className="map-label"
                style={{ left: `${addingAt.x}%`, top: `${addingAt.y}%` }}
                onClick={e => e.stopPropagation()}
              >
                <span className="map-label-orb" />
                <div className="map-label-input-wrap" style={{ transform: `scale(${inputScale})`, transformOrigin: 'center top' }}>
                  <input
                    ref={addInputRef}
                    className="map-label-input"
                    value={addText}
                    onChange={e => setAddText(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') handleAddConfirm();
                      if (e.key === 'Escape') { setAddingAt(null); setAddText(''); }
                    }}
                    placeholder="Location name..."
                  />
                  <button className="map-label-confirm" onClick={handleAddConfirm} disabled={!addText.trim()}>✓</button>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      <div className="wm-footer">
        {startLabel ? (
          <span className="wm-start-info">Starting at: <strong>{startLabel.text}</strong></span>
        ) : labels.length > 0 ? (
          <span className="wm-start-hint">Click a location orb to set your starting point</span>
        ) : (
          <span className="wm-start-hint">Use the + tool to place your first location</span>
        )}
      </div>
    </div>
  );
}
