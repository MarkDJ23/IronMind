import type { CharacterState } from '../types/game';
import './StatusPanel.css';

interface Props {
  character: CharacterState;
  onConditionsChange: (conditions: string[]) => void;
}

const DEBILITY_TIERS = [
  {
    label: 'Conditions',
    items: ['wounded', 'shaken', 'unprepared'],
  },
  {
    label: 'Banes',
    items: ['encumbered', 'maimed'],
  },
  {
    label: 'Burdens',
    items: ['cursed', 'tormented', 'corrupted'],
  },
];

export function StatusPanel({ character, onConditionsChange }: Props) {
  const toggle = (debility: string) => {
    const has = character.conditions.includes(debility);
    const next = has
      ? character.conditions.filter(c => c !== debility)
      : [...character.conditions, debility];
    onConditionsChange(next);
  };

  const activeCount = character.conditions.filter(c =>
    DEBILITY_TIERS.some(t => t.items.includes(c))
  ).length;

  return (
    <div className="status-panel">
      <div className="status-momentum-info">
        <span>Max Momentum: <strong>{character.momentumMax}</strong></span>
        <span>Reset: <strong>+{character.momentumReset}</strong></span>
        {activeCount > 0 && (
          <span className="status-penalty">({activeCount} debilit{activeCount === 1 ? 'y' : 'ies'} active)</span>
        )}
      </div>

      {DEBILITY_TIERS.map(tier => (
        <div key={tier.label} className="status-tier">
          <span className="status-tier-label">{tier.label}</span>
          <div className="status-chips">
            {tier.items.map(d => {
              const active = character.conditions.includes(d);
              return (
                <button
                  key={d}
                  className={`status-chip${active ? ' active' : ''}`}
                  onClick={() => toggle(d)}
                  aria-pressed={active}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
