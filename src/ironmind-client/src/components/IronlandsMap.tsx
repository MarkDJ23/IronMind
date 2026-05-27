import { useState, useRef, useCallback, useEffect } from 'react';
import type { ProgressTrack } from '../types/game';
import './IronlandsMap.css';

interface Region {
  id: string;
  name: string;
  x: number;
  y: number;
}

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

function getJourneyKey(campaignId: string) {
  return `ironmind-journey-dest-${campaignId}`;
}

interface Props {
  currentLocation: string | null;
  activeJourney: ProgressTrack | null;
  campaignId: string;
  onClose: () => void;
}

export function IronlandsMap({ currentLocation, activeJourney, campaignId, onClose }: Props) {
  const [showLabels, setShowLabels] = useState(true);
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [selectedRegion, setSelectedRegion] = useState<Region | null>(null);
  const [journeyDest, setJourneyDest] = useState<string | null>(() => {
    try { return localStorage.getItem(getJourneyKey(campaignId)); } catch { return null; }
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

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

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (e.button !== 0) return;
    setDragging(true);
    setDragStart({ x: e.clientX - translate.x, y: e.clientY - translate.y });
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  }, [translate]);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragging) return;
    setTranslate({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
  }, [dragging, dragStart]);

  const handlePointerUp = useCallback(() => {
    setDragging(false);
  }, []);

  const handleRegionClick = useCallback((region: Region) => {
    setSelectedRegion(prev => prev?.id === region.id ? null : region);
  }, []);

  const handleSetDestination = useCallback((regionId: string) => {
    setJourneyDest(regionId);
    localStorage.setItem(getJourneyKey(campaignId), regionId);
    setSelectedRegion(null);
  }, [campaignId]);

  const handleClearDestination = useCallback(() => {
    setJourneyDest(null);
    localStorage.removeItem(getJourneyKey(campaignId));
  }, [campaignId]);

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
    setScale(1);
    setTranslate({ x: 0, y: 0 });
  };

  const currentRegion = matchRegion(currentLocation);
  const destRegion = journeyDest ? REGIONS.find(r => r.id === journeyDest) ?? null : null;

  const journeyProgress = activeJourney ? activeJourney.progress : 0;
  const journeyBoxes = Math.floor(journeyProgress / 4);

  return (
    <div className="map-overlay" role="dialog" aria-modal="true" aria-label="Ironlands Map">
      <div className="map-container">
        <div className="map-header">
          <span className="map-title">The Ironlands</span>
          <div className="map-controls">
            <button
              className={`map-toggle-btn${showLabels ? ' active' : ''}`}
              onClick={() => setShowLabels(!showLabels)}
            >
              Labels
            </button>
            <button className="map-zoom-btn" onClick={handleZoomIn}>+</button>
            <button className="map-zoom-btn" onClick={handleZoomOut}>−</button>
            <button className="map-zoom-btn" onClick={handleReset}>⌂</button>
            <button className="map-close-btn" onClick={onClose}>✕</button>
          </div>
        </div>

        <div
          className="map-viewport"
          ref={containerRef}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          style={{ cursor: dragging ? 'grabbing' : 'grab' }}
        >
          <div
            className="map-transform"
            style={{
              transform: `translate(${translate.x}px, ${translate.y}px) scale(${scale})`,
              transformOrigin: '0 0',
            }}
          >
            <img
              ref={imgRef}
              className="map-image"
              src={showLabels ? '/ironlands-labeled.jpg' : '/ironlands-unlabeled.jpg'}
              alt="Map of the Ironlands"
              draggable={false}
            />

            <svg className="map-svg-overlay" viewBox="0 0 100 100" preserveAspectRatio="none">
              {currentRegion && destRegion && (
                <JourneyPath
                  from={currentRegion}
                  to={destRegion}
                  progress={journeyBoxes}
                  hasJourney={activeJourney != null}
                />
              )}
            </svg>

            {REGIONS.map(region => {
              const isCurrent = currentRegion?.id === region.id;
              const isDest = destRegion?.id === region.id;
              return (
                <button
                  key={region.id}
                  className={`map-region-marker${isCurrent ? ' current' : ''}${isDest ? ' destination' : ''}`}
                  style={{ left: `${region.x}%`, top: `${region.y}%` }}
                  onClick={(e) => { e.stopPropagation(); handleRegionClick(region); }}
                  title={region.name}
                >
                  {isCurrent && <span className="map-marker-pulse" />}
                  <span className="map-marker-dot" />
                </button>
              );
            })}
          </div>
        </div>

        {currentLocation && (
          <div className="map-location-bar">
            <span className="map-location-label">Location:</span>
            <span className="map-location-value">{currentLocation}</span>
          </div>
        )}

        {selectedRegion && (
          <div className="map-region-info">
            <span className="map-region-name">{selectedRegion.name}</span>
            {activeJourney && selectedRegion.id !== currentRegion?.id && (
              <button
                className="map-dest-btn"
                onClick={() => handleSetDestination(selectedRegion.id)}
              >
                Set as Destination
              </button>
            )}
            {selectedRegion.id === destRegion?.id && (
              <button className="map-dest-btn clear" onClick={handleClearDestination}>
                Clear Destination
              </button>
            )}
          </div>
        )}

        {activeJourney && (
          <div className="map-journey-bar">
            <span className="map-journey-name">{activeJourney.name}</span>
            <span className="map-journey-rank">{activeJourney.rank}</span>
            <div className="map-journey-boxes">
              {Array.from({ length: 10 }, (_, i) => (
                <div key={i} className={`map-journey-box${i < journeyBoxes ? ' filled' : ''}`} />
              ))}
            </div>
            <span className="map-journey-progress">{journeyBoxes}/10</span>
          </div>
        )}
      </div>
    </div>
  );
}

function JourneyPath({ from, to, progress, hasJourney }: {
  from: Region; to: Region; progress: number; hasJourney: boolean;
}) {
  const waypoints: { x: number; y: number }[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    waypoints.push({
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
    });
  }

  const pathD = `M ${from.x} ${from.y} L ${to.x} ${to.y}`;

  return (
    <g>
      <path
        d={pathD}
        fill="none"
        stroke="rgba(200, 170, 100, 0.4)"
        strokeWidth="0.3"
        strokeDasharray="0.8 0.4"
      />
      {hasJourney && waypoints.slice(1, -1).map((wp, i) => (
        <circle
          key={i}
          cx={wp.x}
          cy={wp.y}
          r="0.5"
          fill={i < progress ? 'var(--accent, #c8a84e)' : 'rgba(200, 170, 100, 0.25)'}
          stroke={i < progress ? 'rgba(255, 220, 120, 0.6)' : 'rgba(200, 170, 100, 0.4)'}
          strokeWidth="0.15"
        />
      ))}
    </g>
  );
}
