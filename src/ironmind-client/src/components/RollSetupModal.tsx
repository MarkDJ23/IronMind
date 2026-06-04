import { useState } from 'react';
import type { MoveRequiredResponse, CharacterState } from '../types/game';
import type { StatOption } from './MovePalette';
import './RollSetupModal.css';

const STAT_LABELS: Record<string, string> = {
  edge: 'Edge', heart: 'Heart', iron: 'Iron', shadow: 'Shadow', wits: 'Wits',
  supply: 'Supply', health: 'Health', spirit: 'Spirit', any: 'Choose',
};

export interface RollInitData {
  adds: number;
  actionDie: number;
  challenge1: number;
  challenge2: number;
  overrideStat?: string;
  overrideStatValue?: number;
  isRarity?: boolean;
}

interface Props {
  move: MoveRequiredResponse;
  character?: CharacterState;
  validStats?: StatOption[];
  includeDelve?: boolean;
  onRoll: (data: RollInitData) => void;
  onCancel: () => void;
}

function getStatValue(stat: string, move: MoveRequiredResponse, character?: CharacterState): number {
  if (!character) return move.statValue;
  const map: Record<string, number> = {
    edge: character.edge, heart: character.heart, iron: character.iron,
    shadow: character.shadow, wits: character.wits,
    health: character.health, spirit: character.spirit, supply: character.supply,
  };
  return map[stat] ?? move.statValue;
}

export function RollSetupModal({ move, character, validStats, includeDelve, onRoll, onCancel }: Props) {
  const hasChoice = validStats && validStats.length > 1;
  const [selectedStat, setSelectedStat] = useState(move.stat);
  const [adds, setAdds] = useState(0);
  const [isRarity, setIsRarity] = useState(false);

  const currentStatValue = hasChoice
    ? getStatValue(selectedStat, move, character)
    : move.statValue;

  const handleRoll = () => {
    const override = hasChoice && selectedStat !== move.stat;
    onRoll({
      adds,
      actionDie: Math.ceil(Math.random() * 6),
      challenge1: Math.ceil(Math.random() * 10),
      challenge2: Math.ceil(Math.random() * 10),
      ...(override ? { overrideStat: selectedStat, overrideStatValue: currentStatValue } : {}),
      ...(isRarity ? { isRarity: true } : {}),
    });
  };

  return (
    <div className="rsm-overlay" onClick={onCancel}>
      <div className="rsm-panel" onClick={e => e.stopPropagation()}>
        <div className="rsm-move">{move.moveName}</div>

        {hasChoice ? (
          <div className="rsm-stat-picker">
            {validStats.map(vs => (
              <button
                key={vs.stat}
                className={`rsm-stat-option${selectedStat === vs.stat ? ' active' : ''}`}
                onClick={() => setSelectedStat(vs.stat)}
              >
                <span className="rsm-stat-option__name">{STAT_LABELS[vs.stat] ?? vs.stat} ({getStatValue(vs.stat, move, character)})</span>
                <span className="rsm-stat-option__when">{vs.when}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="rsm-stat">
            <span className="rsm-stat-label">{STAT_LABELS[move.stat] ?? move.stat}</span>
            <span className="rsm-stat-value">{currentStatValue}</span>
          </div>
        )}

        <div className="rsm-adds">
          <span className="rsm-adds-label">Adds</span>
          <button className="rsm-adds-btn" onClick={() => setAdds(a => Math.max(0, a - 1))} disabled={adds <= 0}>-</button>
          <span className="rsm-adds-value">{adds}</span>
          <button className="rsm-adds-btn" onClick={() => setAdds(a => a + 1)}>+</button>
        </div>

        {includeDelve && (
          <label className="rsm-rarity">
            <input type="checkbox" checked={isRarity} onChange={e => setIsRarity(e.target.checked)} />
            Rarity Die
          </label>
        )}

        <div className="rsm-actions">
          <button className="rsm-cancel" onClick={onCancel}>Cancel</button>
          <button className="rsm-roll" onClick={handleRoll}>Roll</button>
        </div>
      </div>
    </div>
  );
}
