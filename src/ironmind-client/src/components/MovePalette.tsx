import { useState, useEffect, useRef } from 'react';
import './MovePalette.css';

export type PaletteMove = {
  id: string;
  name: string;
  stat: string;   // 'edge'|'heart'|'iron'|'shadow'|'wits'|'supply'|'any'|'progress'|'none'
  trigger: string;
};

type Category = { id: string; label: string; moves: PaletteMove[] };

export const CATEGORIES: Category[] = [
  {
    id: 'adventure', label: 'Adventure',
    moves: [
      { id: 'face_danger',           name: 'Face Danger',           stat: 'any',      trigger: 'When you attempt something risky or react to an imminent threat, envision your action and roll.' },
      { id: 'secure_an_advantage',   name: 'Secure an Advantage',   stat: 'any',      trigger: 'When you assess a situation, make preparations, or attempt to gain leverage, envision your action and roll.' },
      { id: 'gather_information',    name: 'Gather Information',    stat: 'wits',     trigger: 'When you search an area, ask questions, conduct an investigation, or follow a track, roll +wits.' },
      { id: 'heal',                  name: 'Heal',                  stat: 'wits',     trigger: 'When you treat an injury or ailment, roll +wits.' },
      { id: 'resupply',              name: 'Resupply',              stat: 'wits',     trigger: 'When you hunt, forage, or scavenge, roll +wits.' },
      { id: 'make_camp',             name: 'Make Camp',             stat: 'supply',   trigger: 'When you rest and recover for several hours in the wild, roll +supply.' },
      { id: 'undertake_a_journey',   name: 'Undertake a Journey',   stat: 'wits',     trigger: 'When you travel across hazardous or unfamiliar lands, roll +wits.' },
      { id: 'reach_your_destination', name: 'Reach Your Destination', stat: 'progress', trigger: 'When your journey comes to an end, roll the challenge dice and compare to your progress.' },
    ],
  },
  {
    id: 'relationship', label: 'Relationship',
    moves: [
      { id: 'compel',             name: 'Compel',             stat: 'heart',    trigger: 'When you attempt to persuade someone to do something, roll +heart (or +iron or +shadow).' },
      { id: 'sojourn',            name: 'Sojourn',            stat: 'heart',    trigger: 'When you spend time in a community seeking rest, recuperation, or support, roll +heart.' },
      { id: 'draw_the_circle',    name: 'Draw the Circle',    stat: 'heart',    trigger: 'When you challenge someone to a formal duel, or accept a challenge, roll +heart.' },
      { id: 'forge_a_bond',       name: 'Forge a Bond',       stat: 'heart',    trigger: 'When you spend significant time with a person or community, roll +heart.' },
      { id: 'test_your_bond',     name: 'Test Your Bond',     stat: 'heart',    trigger: 'When your bond is tested through conflict, betrayal, or circumstance, roll +heart.' },
      { id: 'write_your_epilogue', name: 'Write Your Epilogue', stat: 'progress', trigger: 'When you retire from your life as Ironsworn, roll the challenge dice and compare to your bonds progress.' },
    ],
  },
  {
    id: 'combat', label: 'Combat',
    moves: [
      { id: 'enter_the_fray',  name: 'Enter the Fray',  stat: 'heart',    trigger: 'When you enter into combat, roll +heart (wary) or +edge (facing a distant foe) or +shadow (ambushing).' },
      { id: 'strike',          name: 'Strike',          stat: 'iron',     trigger: 'When you attack in close quarters, roll +iron. When you attack at range, roll +edge.' },
      { id: 'clash',           name: 'Clash',           stat: 'iron',     trigger: 'When your foe attacks and you stand and fight, roll +iron. Against a ranged attack, roll +edge.' },
      { id: 'turn_the_tide',   name: 'Turn the Tide',   stat: 'any',      trigger: 'Once per fight, when you risk it all, you may make another move and add +1.' },
      { id: 'end_the_fight',   name: 'End the Fight',   stat: 'progress', trigger: 'When you make a progress roll to defeat your foe, roll the challenge dice and compare to your progress.' },
      { id: 'battle',          name: 'Battle',          stat: 'edge',     trigger: 'When you fight a battle and the outcome is uncertain, envision your approach and roll.' },
    ],
  },
  {
    id: 'suffer', label: 'Suffer',
    moves: [
      { id: 'endure_harm',    name: 'Endure Harm',    stat: 'iron',  trigger: 'When you face physical damage, suffer -health equal to the harm and roll +iron or +heart.' },
      { id: 'face_death',     name: 'Face Death',     stat: 'heart', trigger: 'When you are brought to the brink of death, roll +heart.' },
      { id: 'endure_stress',  name: 'Endure Stress',  stat: 'heart', trigger: 'When you face mental shock or despair, suffer -spirit equal to the stress and roll +heart or +iron.' },
      { id: 'face_desolation', name: 'Face Desolation', stat: 'heart', trigger: 'When you are brought to the brink of desolation, roll +heart.' },
      { id: 'out_of_supply',  name: 'Out of Supply',  stat: 'none',  trigger: 'When your supply falls to 0, suffer -1 to health, spirit, and momentum.' },
      { id: 'face_a_setback', name: 'Face a Setback', stat: 'none',  trigger: 'When your momentum is at its minimum and you suffer additional -momentum, choose one: lose 1 health, spirit, or supply.' },
    ],
  },
  {
    id: 'quest', label: 'Quest',
    moves: [
      { id: 'swear_an_iron_vow',  name: 'Swear an Iron Vow',  stat: 'heart',    trigger: 'When you swear upon iron to complete a quest, roll +heart.' },
      { id: 'reach_a_milestone',  name: 'Reach a Milestone',  stat: 'none',     trigger: 'When you make significant progress in your quest, mark progress per the rank of the vow.' },
      { id: 'fulfill_your_vow',   name: 'Fulfill Your Vow',   stat: 'progress', trigger: 'When you achieve what you swore to do, roll the challenge dice and compare to your progress.' },
      { id: 'forsake_your_vow',   name: 'Forsake Your Vow',   stat: 'none',     trigger: 'When you renounce your quest, or when you choose to abandon it, clear the progress and suffer the cost.' },
      { id: 'advance',            name: 'Advance',            stat: 'none',     trigger: 'When you focus on your skills or spend time in reflection, you may spend 3 experience to add a new asset, or 2 to upgrade one.' },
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
      { id: 'discover_a_site',      name: 'Discover a Site',      stat: 'none',     trigger: 'When you resolve to enter a perilous site in pursuit of an objective, choose the theme and domain and give it a rank.' },
      { id: 'delve_the_depths',     name: 'Delve the Depths',     stat: 'any',      trigger: 'When you traverse an area within a perilous site, envision your surroundings. Roll +edge (haste), +shadow (stealth/trickery), or +wits (observation/expertise).' },
      { id: 'find_an_opportunity',  name: 'Find an Opportunity',  stat: 'none',     trigger: 'When you encounter a helpful situation or feature within a site, roll on the opportunity table.' },
      { id: 'reveal_a_danger',      name: 'Reveal a Danger',      stat: 'none',     trigger: 'When you encounter a risky situation within a site, envision the danger or roll on the danger table.' },
      { id: 'check_your_gear',      name: 'Check Your Gear',      stat: 'supply',   trigger: 'When you check to see if you have a specific helpful item, and you have at least +1 supply, roll +supply.' },
      { id: 'locate_your_objective', name: 'Locate Your Objective', stat: 'progress', trigger: 'When your exploration of a site comes to an end, roll the challenge dice and compare to your progress. Momentum is ignored.' },
      { id: 'escape_the_depths',    name: 'Escape the Depths',    stat: 'any',      trigger: 'When you flee or withdraw from a site. Roll +edge (speed), +heart (steel yourself), +iron (fight), +wits (retrace/navigate), or +shadow (stealth).' },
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
  onJournal?: () => void;
  rightButtons?: React.ReactNode;
}

export function MovePalette({ character, disabled, includeDelve, onRollMove, onNarrateMove, onJournal, rightButtons }: Props) {
  const [open, setOpen] = useState<string | null>(null);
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
    if (move.stat === 'none' || move.stat === 'progress') {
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
                    role="menuitem"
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
    </div>
  );
}

