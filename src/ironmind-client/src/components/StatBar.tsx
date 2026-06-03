import { useState, useEffect, useRef, type RefObject } from 'react';
import type { CharacterState, ProgressTrack } from '../types/game';
import './StatBar.css';

interface Props {
  character: CharacterState;
  activeCombat: ProgressTrack[];
  campaignName?: string | null;
  onMeterChange?: (meter: 'health' | 'spirit' | 'supply', value: number) => void;
  onMomentumChange?: (value: number) => void;
  onOracle?: () => void;
  oracleOpen?: boolean;
  oracleBtnRef?: RefObject<HTMLButtonElement | null>;
  includeDelve?: boolean;
  onLearnFailures?: () => void;
  onSettings?: () => void;
  onBackToMenu?: () => void;
  exchangeCount?: number;
}


function OrbMeter({
  label, value, max, onChange,
}: {
  label: string; value: number; max: number;
  onChange?: (v: number) => void;
}) {
  return (
    <div className="orb-meter">
      <span className="orb-label">{label}</span>
      <button
        className={`orb-zero-btn${value === 0 ? ' active' : ''}`}
        onClick={() => onChange?.(0)}
        aria-label={`Set ${label} to 0`}
        title={`${label} 0`}
      >
        0
      </button>
      <div className="orb-track">
        {Array.from({ length: max }, (_, i) => {
          const orbVal = i + 1;
          const filled = orbVal <= value;
          const colorCls = filled
            ? (value === 1 ? 'critical' : value === 2 ? 'low' : 'full')
            : 'empty';
          return (
            <button
              key={i}
              className={`orb ${colorCls}`}
              onClick={() => onChange?.(orbVal)}
              aria-label={`Set ${label} to ${orbVal}`}
              title={`${label} ${orbVal}`}
            />
          );
        })}
      </div>
    </div>
  );
}

const MOMENTUM_MIN = -6;

function MomentumTrack({
  value, max, onChange,
}: {
  value: number; max: number;
  onChange?: (v: number) => void;
}) {
  const boxes = Array.from({ length: max - MOMENTUM_MIN + 1 }, (_, i) => MOMENTUM_MIN + i);
  const prevValue = useRef(value);
  const [delta, setDelta] = useState<number | null>(null);
  const [deltaKey, setDeltaKey] = useState(0);

  useEffect(() => {
    const diff = value - prevValue.current;
    prevValue.current = value;
    if (diff !== 0) {
      setDelta(diff);
      setDeltaKey(k => k + 1);
    }
  }, [value]);

  return (
    <div className="momentum-track">
      <span className="orb-label">Momentum</span>
      <div className="momentum-boxes">
        {boxes.map(v => {
          const isActive = v === value;
          const zoneCls = v < 0 ? 'neg' : v > 0 ? 'pos' : 'zero';
          return (
            <button
              key={v}
              className={`momentum-box ${zoneCls}${isActive ? ' active' : ''}`}
              onClick={() => onChange?.(v)}
              title={`${v > 0 ? '+' : ''}${v}`}
              aria-label={`Set momentum to ${v}`}
            >
              {v === 0 && <span className="momentum-zero-tick" />}
            </button>
          );
        })}
      </div>
      <span className={`momentum-num${value < 0 ? ' negative' : ''}`}>
        {value > 0 ? '+' : ''}{value}
        {delta !== null && (
          <span
            key={deltaKey}
            className={`momentum-delta${delta > 0 ? ' positive' : ' negative'}`}
            onAnimationEnd={() => setDelta(null)}
          >
            {delta > 0 ? '+' : ''}{delta}
          </span>
        )}
      </span>
    </div>
  );
}

export function StatBar({ character: c, activeCombat, campaignName, onMeterChange, onMomentumChange, onOracle, oracleOpen, oracleBtnRef, includeDelve, onLearnFailures, onSettings, onBackToMenu, exchangeCount }: Props) {
  const primaryFoe = activeCombat?.[0] ?? null;
  const combatBoxes = primaryFoe ? Math.floor(primaryFoe.progress / 4) : 0;

  return (
    <div className="statbar">
      <div className="statbar-main">
        <div className="statbar-identity" title={campaignName ? `${campaignName} — ${c.name}` : c.name}>
          {campaignName && <span className="statbar-campaign">{campaignName}</span>}
          {campaignName && <span className="statbar-sep">—</span>}
          <span className="statbar-name">{c.name}</span>
        </div>

        <div className="statbar-tracks">
          <div className="statbar-meters">
            <OrbMeter label="Health" value={c.health} max={5}
              onChange={onMeterChange && (v => onMeterChange('health', v))} />
            <OrbMeter label="Spirit" value={c.spirit} max={5}
              onChange={onMeterChange && (v => onMeterChange('spirit', v))} />
            <OrbMeter label="Supply" value={c.supply} max={5}
              onChange={onMeterChange && (v => onMeterChange('supply', v))} />
          </div>
          <MomentumTrack value={c.momentum} max={c.momentumMax}
            onChange={onMomentumChange} />
        </div>

        <div className="statbar-actions">
          {includeDelve && c.failureProgress > 0 && (
            <button
              className={`statbar-btn${Math.floor(c.failureProgress / 4) >= 6 ? ' statbar-fail-ready' : ''}`}
              onClick={onLearnFailures}
              disabled={Math.floor(c.failureProgress / 4) < 6}
              title={`Failure track: ${Math.floor(c.failureProgress / 4)}/10 boxes${Math.floor(c.failureProgress / 4) >= 6 ? ' — Learn from Your Failures available' : ''}`}
            >
              Failures {Math.floor(c.failureProgress / 4)}/10
            </button>
          )}
          {(exchangeCount ?? 0) > 0 && (
            <span className="statbar-token-chip" title="Exchanges this session">
              {exchangeCount} exchanges
            </span>
          )}
          {onOracle      && <button ref={oracleBtnRef} className={`statbar-btn${oracleOpen ? ' active' : ''}`} onClick={onOracle} title="Oracle" aria-label="Oracle">Oracle</button>}
          {onSettings    && <button className="statbar-btn" onClick={onSettings}    title="Settings"           aria-label="Settings">⚙</button>}
          {onBackToMenu  && <button className="statbar-btn" onClick={onBackToMenu}  title="Back to campaigns"              >← Campaigns</button>}
        </div>
      </div>

      {((activeCombat?.length ?? 0) > 0 || c.conditions.length > 0) && (
        <div className="statbar-extra">
          {primaryFoe && (
            <div className="combat-track">
              <span className="combat-label">
                {primaryFoe.name} <em>({primaryFoe.rank})</em>{activeCombat.length > 1 ? ` +${activeCombat.length - 1} more` : ''}
              </span>
              <div className="progress-boxes">
                {Array.from({ length: 10 }, (_, i) => (
                  <div key={i} className={`progress-box${i < combatBoxes ? ' filled' : ''}`} />
                ))}
              </div>
              <span className="combat-label">{combatBoxes}/10</span>
            </div>
          )}
          {c.conditions.length > 0 && (
            <div className="conditions">
              {c.conditions.map(cond => (
                <span key={cond} className="condition-chip">{cond}</span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
