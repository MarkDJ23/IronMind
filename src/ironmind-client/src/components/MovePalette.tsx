import { useState, useEffect, useRef } from 'react';
import { MOVE_OUTCOMES } from '../data/moveOutcomes';
import './MovePalette.css';

export type StatOption = { stat: string; when: string };

export type PaletteMove = {
  id: string;
  name: string;
  stat: string;   // default stat: 'edge'|'heart'|'iron'|'shadow'|'wits'|'supply'|'any'|'progress'|'none'
  validStats?: StatOption[];
  trigger: string;
};

type Category = { id: string; label: string; moves: PaletteMove[] };

export const CATEGORIES: Category[] = [
  {
    id: 'adventure', label: 'Adventure',
    moves: [
      { id: 'face_danger', name: 'Face Danger', stat: 'any', trigger: 'When you attempt something risky or react to an imminent threat, envision your action and roll.', validStats: [
        { stat: 'edge', when: 'Speed, agility, or precision' },
        { stat: 'heart', when: 'Courage, loyalty, or charm' },
        { stat: 'iron', when: 'Aggressive action, strength, or endurance' },
        { stat: 'shadow', when: 'Deception, stealth, or trickery' },
        { stat: 'wits', when: 'Expertise, insight, or observation' },
      ]},
      { id: 'secure_an_advantage', name: 'Secure an Advantage', stat: 'any', trigger: 'When you assess a situation, make preparations, or attempt to gain leverage, envision your action and roll.', validStats: [
        { stat: 'edge', when: 'Speed, agility, or precision' },
        { stat: 'heart', when: 'Courage, loyalty, or charm' },
        { stat: 'iron', when: 'Aggressive action, strength, or endurance' },
        { stat: 'shadow', when: 'Deception, stealth, or trickery' },
        { stat: 'wits', when: 'Expertise, insight, or observation' },
      ]},
      { id: 'gather_information', name: 'Gather Information', stat: 'wits', trigger: 'When you search an area, ask questions, conduct an investigation, or follow a track, roll +wits.', validStats: [
        { stat: 'wits', when: 'Search, investigate, or follow a track' },
      ]},
      { id: 'heal', name: 'Heal', stat: 'wits', trigger: 'When you treat an injury or ailment, roll +wits. If healing self, roll lower of +wits or +iron.', validStats: [
        { stat: 'wits', when: 'Treating others' },
        { stat: 'iron', when: 'Healing yourself (use lower of wits or iron)' },
      ]},
      { id: 'resupply', name: 'Resupply', stat: 'wits', trigger: 'When you hunt, forage, or scavenge, roll +wits.', validStats: [
        { stat: 'wits', when: 'Hunt, forage, or scavenge' },
      ]},
      { id: 'make_camp', name: 'Make Camp', stat: 'supply', trigger: 'When you rest and recover for several hours in the wild, roll +supply.', validStats: [
        { stat: 'supply', when: 'Rest in the wild' },
      ]},
      { id: 'undertake_a_journey', name: 'Undertake a Journey', stat: 'wits', trigger: 'When you travel across hazardous or unfamiliar lands, roll +wits.', validStats: [
        { stat: 'wits', when: 'Travel across hazardous or unfamiliar lands' },
      ]},
      { id: 'reach_your_destination', name: 'Reach Your Destination', stat: 'progress', trigger: 'When your journey comes to an end, roll the challenge dice and compare to your progress.' },
    ],
  },
  {
    id: 'relationship', label: 'Relationship',
    moves: [
      { id: 'compel', name: 'Compel', stat: 'heart', trigger: 'When you attempt to persuade someone to do something, envision your approach and roll.', validStats: [
        { stat: 'heart', when: 'Charm, pacify, barter, or convince (+1 if bonded)' },
        { stat: 'iron', when: 'Threaten or incite' },
        { stat: 'shadow', when: 'Lie or swindle' },
      ]},
      { id: 'sojourn', name: 'Sojourn', stat: 'heart', trigger: 'When you spend time in a community seeking rest, recuperation, or support, roll +heart.', validStats: [
        { stat: 'heart', when: 'Seek assistance in a community (+1 if bonded)' },
      ]},
      { id: 'draw_the_circle', name: 'Draw the Circle', stat: 'heart', trigger: 'When you challenge someone to a formal duel, or accept a challenge, roll +heart.', validStats: [
        { stat: 'heart', when: 'Challenge or accept a duel (+1 if bonded community)' },
      ]},
      { id: 'forge_a_bond', name: 'Forge a Bond', stat: 'heart', trigger: 'When you spend significant time with a person or community, roll +heart.', validStats: [
        { stat: 'heart', when: 'Stand together or make sacrifices for their cause' },
      ]},
      { id: 'test_your_bond', name: 'Test Your Bond', stat: 'heart', trigger: 'When your bond is tested through conflict, betrayal, or circumstance, roll +heart.', validStats: [
        { stat: 'heart', when: 'Bond tested by conflict or betrayal' },
      ]},
      { id: 'write_your_epilogue', name: 'Write Your Epilogue', stat: 'progress', trigger: 'When you retire from your life as Ironsworn, roll the challenge dice and compare to your bonds progress.' },
    ],
  },
  {
    id: 'combat', label: 'Combat',
    moves: [
      { id: 'enter_the_fray', name: 'Enter the Fray', stat: 'heart', trigger: 'When you enter into combat, set the rank of your foe(s), then roll to determine who is in control.', validStats: [
        { stat: 'heart', when: 'Facing off against your foe' },
        { stat: 'shadow', when: 'Ambushing or moving into position against an unaware foe' },
        { stat: 'wits', when: 'Ambushed' },
      ]},
      { id: 'strike', name: 'Strike', stat: 'iron', trigger: 'When you have initiative and attack, roll +iron (close quarters) or +edge (ranged).', validStats: [
        { stat: 'iron', when: 'Close quarters attack' },
        { stat: 'edge', when: 'Ranged attack' },
      ]},
      { id: 'clash', name: 'Clash', stat: 'iron', trigger: 'When your foe has initiative and you fight back, roll +iron (close quarters) or +edge (ranged).', validStats: [
        { stat: 'iron', when: 'Close quarters fight' },
        { stat: 'edge', when: 'Ranged exchange or shooting at an advancing foe' },
      ]},
      { id: 'turn_the_tide', name: 'Turn the Tide', stat: 'any', trigger: 'Once per fight, when you risk it all, you may make another move and add +1.' },
      { id: 'end_the_fight', name: 'End the Fight', stat: 'progress', trigger: 'When you make a progress roll to defeat your foe, roll the challenge dice and compare to your progress.' },
      { id: 'battle', name: 'Battle', stat: 'any', trigger: 'When you fight a battle and it happens in a blur, envision your objective and roll.', validStats: [
        { stat: 'edge', when: 'Fight at range or using speed and terrain' },
        { stat: 'heart', when: 'Fight depending on courage, allies, or companions' },
        { stat: 'iron', when: 'Fight in close to overpower opponents' },
        { stat: 'shadow', when: 'Fight using trickery to befuddle opponents' },
        { stat: 'wits', when: 'Fight using careful tactics to outsmart opponents' },
      ]},
    ],
  },
  {
    id: 'suffer', label: 'Suffer',
    moves: [
      { id: 'endure_harm', name: 'Endure Harm', stat: 'iron', trigger: 'When you face physical damage, suffer -health equal to the harm, then roll +health or +iron (whichever is higher).', validStats: [
        { stat: 'iron', when: 'Use iron (if higher than current health)' },
        { stat: 'health', when: 'Use health (if higher than iron)' },
      ]},
      { id: 'face_death', name: 'Face Death', stat: 'heart', trigger: 'When you are brought to the brink of death, roll +heart.', validStats: [
        { stat: 'heart', when: 'Glimpse the world beyond' },
      ]},
      { id: 'endure_stress', name: 'Endure Stress', stat: 'heart', trigger: 'When you face mental shock or despair, suffer -spirit, then roll +heart or +spirit (whichever is higher).', validStats: [
        { stat: 'heart', when: 'Use heart (if higher than current spirit)' },
        { stat: 'spirit', when: 'Use spirit (if higher than heart)' },
      ]},
      { id: 'face_desolation', name: 'Face Desolation', stat: 'heart', trigger: 'When you are brought to the brink of desolation, roll +heart.', validStats: [
        { stat: 'heart', when: 'Brink of desolation' },
      ]},
      { id: 'out_of_supply', name: 'Out of Supply', stat: 'none', trigger: 'When your supply falls to 0, suffer -1 to health, spirit, and momentum.' },
      { id: 'face_a_setback', name: 'Face a Setback', stat: 'none', trigger: 'When your momentum is at its minimum and you suffer additional -momentum, choose one: lose 1 health, spirit, or supply.' },
    ],
  },
  {
    id: 'quest', label: 'Quest',
    moves: [
      { id: 'swear_an_iron_vow', name: 'Swear an Iron Vow', stat: 'heart', trigger: 'When you swear upon iron to complete a quest, roll +heart (+1 if bonded).', validStats: [
        { stat: 'heart', when: 'Swear an oath (+1 if bonded to person or community)' },
      ]},
      { id: 'reach_a_milestone', name: 'Reach a Milestone', stat: 'none', trigger: 'When you make significant progress in your quest, mark progress per the rank of the vow.' },
      { id: 'fulfill_your_vow', name: 'Fulfill Your Vow', stat: 'progress', trigger: 'When you achieve what you swore to do, roll the challenge dice and compare to your progress.' },
      { id: 'forsake_your_vow', name: 'Forsake Your Vow', stat: 'none', trigger: 'When you renounce your quest, or when you choose to abandon it, clear the progress and suffer the cost.' },
      { id: 'advance', name: 'Advance', stat: 'none', trigger: 'When you focus on your skills or spend time in reflection, you may spend 3 experience to add a new asset, or 2 to upgrade one.' },
    ],
  },
  {
    id: 'fate', label: 'Fate',
    moves: [
      { id: 'pay_the_price',  name: 'Pay the Price',  stat: 'none', trigger: 'When you suffer the outcome of a move, choose one that fits or roll on the Pay the Price table.' },
      { id: 'ask_the_oracle', name: 'Ask the Oracle', stat: 'none', trigger: 'When you seek to resolve questions, discover details, or let fate decide an outcome, roll on the relevant oracle table.' },
    ],
  },
];

export const DELVE_CATEGORIES: Category[] = [
  {
    id: 'delve', label: 'Delve',
    moves: [
      { id: 'discover_a_site', name: 'Discover a Site', stat: 'none', trigger: 'When you resolve to enter a perilous site in pursuit of an objective, choose the theme and domain and give it a rank.' },
      { id: 'delve_the_depths', name: 'Delve the Depths', stat: 'any', trigger: 'When you traverse an area within a perilous site, envision your approach and roll.', validStats: [
        { stat: 'edge', when: 'Navigate with haste' },
        { stat: 'shadow', when: 'Move with stealth or trickery' },
        { stat: 'wits', when: 'Scout ahead or observe carefully' },
      ]},
      { id: 'find_an_opportunity', name: 'Find an Opportunity', stat: 'none', trigger: 'When you encounter a helpful situation or feature within a site, roll on the opportunity table.' },
      { id: 'reveal_a_danger', name: 'Reveal a Danger', stat: 'none', trigger: 'When you encounter a risky situation within a site, envision the danger or roll on the danger table.' },
      { id: 'check_your_gear', name: 'Check Your Gear', stat: 'supply', trigger: 'When you check to see if you have a specific helpful item, and you have at least +1 supply, roll +supply.', validStats: [
        { stat: 'supply', when: 'Check if you have a specific item' },
      ]},
      { id: 'locate_your_objective', name: 'Locate Your Objective', stat: 'progress', trigger: 'When your exploration of a site comes to an end, roll the challenge dice and compare to your progress. Momentum is ignored.' },
      { id: 'escape_the_depths', name: 'Escape the Depths', stat: 'any', trigger: 'When you flee or withdraw from a site, envision how you find your way out and roll.', validStats: [
        { stat: 'edge', when: 'Flee with speed' },
        { stat: 'heart', when: 'Steel yourself and push through' },
        { stat: 'iron', when: 'Fight your way out' },
        { stat: 'wits', when: 'Retrace your steps or navigate' },
        { stat: 'shadow', when: 'Sneak out with stealth' },
      ]},
    ],
  },
  {
    id: 'threat', label: 'Threat',
    moves: [
      { id: 'advance_a_threat', name: 'Advance a Threat', stat: 'none', trigger: 'When you give ground to a threat through inaction, failure, or delay, roll on the threat\'s menace table and envision how it manifests.' },
      { id: 'take_a_hiatus',    name: 'Take a Hiatus',    stat: 'none', trigger: 'When you spend extended time recovering in a safe place while a threat is active, reset your meters. Then, for each active threat, Advance a Threat.' },
    ],
  },
  {
    id: 'failure', label: 'Failure',
    moves: [
      { id: 'mark_your_failure',         name: 'Mark Your Failure',         stat: 'none',     trigger: 'When you score a miss, mark a tick on your failure track. On a miss on a progress move, mark two ticks.' },
      { id: 'learn_from_your_failures',  name: 'Learn from Your Failures',  stat: 'progress', trigger: 'When you reflect on your hardships and your failure track is +6 or greater, roll the challenge dice and compare to your progress.' },
    ],
  },
  {
    id: 'rarity', label: 'Rarity',
    moves: [
      { id: 'wield_a_rarity', name: 'Wield a Rarity', stat: 'any', trigger: 'When you make a move aided by an augmented asset, roll your rarity die in place of your action die.' },
    ],
  },
];

interface Props {
  character: Record<string, number>;
  disabled: boolean;
  includeDelve?: boolean;
  onRollMove: (move: PaletteMove, statValue: number) => void;
  onNarrateMove: (moveName: string) => void;
  onProgressMove?: (move: PaletteMove) => void;
  onJournal?: () => void;
  rightButtons?: React.ReactNode;
}

export function MovePalette({ character, disabled, includeDelve, onRollMove, onNarrateMove, onProgressMove, onJournal, rightButtons }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const [infoMove, setInfoMove] = useState<PaletteMove | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const handleMove = (move: PaletteMove) => {
    setOpen(null);
    if (move.stat === 'progress' && onProgressMove) {
      onProgressMove(move);
    } else if (move.stat === 'none' || move.stat === 'progress') {
      onNarrateMove(move.name);
    } else {
      const statValue = move.stat === 'any' ? 2 : (character[move.stat] ?? 2);
      onRollMove(move, statValue);
    }
  };

  const STATS = ['edge', 'heart', 'iron', 'shadow', 'wits'] as const;
  const categories = includeDelve ? [...CATEGORIES, ...DELVE_CATEGORIES] : CATEGORIES;

  return (
    <div className="move-palette" ref={ref}>
      <div className="palette-stats">
        {STATS.map(s => (
          <button
            key={s}
            className="palette-stat-chip"
            disabled={disabled}
            onClick={() => onRollMove(
              { id: `roll_${s}`, name: `Roll +${s}`, stat: s, trigger: `Roll +${s}` },
              character[s] ?? 0
            )}
          >
            <span className="palette-stat-abbr">{s[0].toUpperCase()}</span>
            <span className="palette-stat-val">{character[s]}</span>
          </button>
        ))}
        {onJournal && (
          <button className="palette-journal-btn" onClick={onJournal} title="Journal" aria-label="Journal">
            <svg viewBox="0 0 20 20" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="2" width="12" height="16" rx="1.5" />
              <line x1="4" y1="2" x2="4" y2="18" strokeWidth="2.5" />
              <line x1="8" y1="6" x2="13" y2="6" />
              <line x1="8" y1="9" x2="13" y2="9" />
              <line x1="8" y1="12" x2="11" y2="12" />
            </svg>
          </button>
        )}
      </div>
      <div className="palette-center">
        {categories.map(cat => (
          <div key={cat.id} className="palette-cat">
            <button
              className={`palette-btn cat-${cat.id} ${open === cat.id ? 'active' : ''}`}
              onClick={() => setOpen(o => o === cat.id ? null : cat.id)}
              disabled={disabled}
              aria-expanded={open === cat.id}
            >
              {cat.label}
            </button>

            {open === cat.id && (
              <div className="palette-dropdown" role="menu">
                <div className="palette-dropdown-label">{cat.label}</div>
                {cat.moves.map(move => (
                  <button
                    key={move.id}
                    className="palette-move-btn"
                    onClick={() => handleMove(move)}
                    onContextMenu={(e) => { e.preventDefault(); setInfoMove(move); setOpen(null); }}
                    role="menuitem"
                    title="Right-click to view details"
                  >
                    <span className="palette-move-name">{move.name}</span>
                    {move.stat !== 'none' && (
                      <span className="palette-move-stat">
                        {move.stat === 'progress' ? 'progress' : move.stat === 'any' ? 'any stat' : `+${move.stat}`}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      {rightButtons ? (
        <div className="palette-right">{rightButtons}</div>
      ) : <div />}

      {infoMove && (
        <div className="move-info-overlay" onClick={() => setInfoMove(null)}>
          <div className="move-info-modal" onClick={e => e.stopPropagation()}>
            <div className="move-info-header">
              <h3 className="move-info-name">{infoMove.name}</h3>
              <button className="move-info-close" onClick={() => setInfoMove(null)}>✕</button>
            </div>
            <p className="move-info-trigger">{infoMove.trigger}</p>
            {infoMove.validStats && infoMove.validStats.length > 0 && (
              <div className="move-info-stats">
                {infoMove.validStats.map(vs => (
                  <div key={vs.stat} className="move-info-stat">
                    <span className="move-info-stat__name">+{vs.stat}</span>
                    <span className="move-info-stat__when">{vs.when}</span>
                  </div>
                ))}
              </div>
            )}
            {(() => {
              const outcomes = MOVE_OUTCOMES.get(infoMove.name.toLowerCase());
              if (!outcomes) return null;
              return (
                <div className="move-info-outcomes">
                  <div className="move-info-outcome move-info-outcome--strong">
                    <span className="move-info-outcome__label">Strong Hit</span>
                    <span className="move-info-outcome__text">{outcomes.strong_hit}</span>
                  </div>
                  <div className="move-info-outcome move-info-outcome--weak">
                    <span className="move-info-outcome__label">Weak Hit</span>
                    <span className="move-info-outcome__text">{outcomes.weak_hit}</span>
                  </div>
                  <div className="move-info-outcome move-info-outcome--miss">
                    <span className="move-info-outcome__label">Miss</span>
                    <span className="move-info-outcome__text">{outcomes.miss}</span>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

