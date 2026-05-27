import type { CharacterState, ProgressTrack } from '../types/game';
import type { TokenUsage } from '../services/api';
import './StatBar.css';

interface Props {
  character: CharacterState;
  activeCombat: ProgressTrack | null;
  onMeterChange?: (meter: 'health' | 'spirit' | 'supply', value: number) => void;
  onMomentumChange?: (value: number) => void;
  onJournal?: () => void;
  onSettings?: () => void;
  onBackToMenu?: () => void;
  onReset?: () => void;
  tokenUsage?: TokenUsage;
}

function fmtTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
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
              onClick={() => onChange?.(filled ? orbVal - 1 : orbVal)}
              aria-label={`Set ${label} to ${filled ? orbVal - 1 : orbVal}`}
              title={`${label} ${filled ? orbVal - 1 : orbVal}`}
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
      </span>
    </div>
  );
}

export function StatBar({ character: c, activeCombat, onMeterChange, onMomentumChange, onJournal, onSettings, onBackToMenu, onReset, tokenUsage }: Props) {
  const combatBoxes = activeCombat ? Math.floor(activeCombat.progress / 4) : 0;

  return (
    <div className="statbar">
      <div className="statbar-main">
        <div className="statbar-left">
          <div className="statbar-name">{c.name}</div>
          <OrbMeter label="Health" value={c.health} max={5}
            onChange={onMeterChange && (v => onMeterChange('health', v))} />
          <OrbMeter label="Spirit" value={c.spirit} max={5}
            onChange={onMeterChange && (v => onMeterChange('spirit', v))} />
          <OrbMeter label="Supply" value={c.supply} max={5}
            onChange={onMeterChange && (v => onMeterChange('supply', v))} />
        </div>

        <div className="statbar-center">
          <MomentumTrack value={c.momentum} max={c.momentumMax}
            onChange={onMomentumChange} />
        </div>

        <div className="statbar-right">
          {tokenUsage && (tokenUsage.input + tokenUsage.output) > 0 && (
            <span
              className="statbar-token-chip"
              title={`Input: ${tokenUsage.input.toLocaleString()} · Output: ${tokenUsage.output.toLocaleString()}`}
            >
              {fmtTokens(tokenUsage.input + tokenUsage.output)} tok
            </span>
          )}
          {onJournal      && <button className="statbar-btn" onClick={onJournal}     title="Journal"            aria-label="Journal">Journal</button>}
          {onSettings    && <button className="statbar-btn" onClick={onSettings}    title="Settings"           aria-label="Settings">⚙</button>}
          {onBackToMenu  && <button className="statbar-btn" onClick={onBackToMenu}  title="Back to campaigns"              >← Campaigns</button>}
          {onReset       && <button className="statbar-btn" onClick={onReset}       title="Reset session"                  >↺</button>}
        </div>
      </div>

      {(activeCombat || c.conditions.length > 0) && (
        <div className="statbar-extra">
          {activeCombat && (
            <div className="combat-track">
              <span className="combat-label">
                ⚔ {activeCombat.name} <em>({activeCombat.rank})</em>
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
