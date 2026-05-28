import { useState } from 'react';
import type { MoveRequiredResponse } from '../types/game';
import './RollSetupModal.css';

const STAT_LABELS: Record<string, string> = {
  edge: 'Edge', heart: 'Heart', iron: 'Iron', shadow: 'Shadow', wits: 'Wits',
  supply: 'Supply', any: 'Choose',
};

export interface RollInitData {
  adds: number;
  actionDie: number;
  challenge1: number;
  challenge2: number;
}

interface Props {
  move: MoveRequiredResponse;
  onRoll: (data: RollInitData) => void;
  onCancel: () => void;
}

export function RollSetupModal({ move, onRoll, onCancel }: Props) {
  const [adds, setAdds] = useState(0);

  const handleRoll = () => {
    onRoll({
      adds,
      actionDie: Math.ceil(Math.random() * 6),
      challenge1: Math.ceil(Math.random() * 10),
      challenge2: Math.ceil(Math.random() * 10),
    });
  };

  return (
    <div className="rsm-overlay" onClick={onCancel}>
      <div className="rsm-panel" onClick={e => e.stopPropagation()}>
        <div className="rsm-move">{move.moveName}</div>

        <div className="rsm-stat">
          <span className="rsm-stat-label">{STAT_LABELS[move.stat] ?? move.stat}</span>
          <span className="rsm-stat-value">{move.statValue}</span>
        </div>

        <div className="rsm-adds">
          <span className="rsm-adds-label">Adds</span>
          <button className="rsm-adds-btn" onClick={() => setAdds(a => Math.max(0, a - 1))} disabled={adds <= 0}>-</button>
          <span className="rsm-adds-value">{adds}</span>
          <button className="rsm-adds-btn" onClick={() => setAdds(a => a + 1)}>+</button>
        </div>

        <div className="rsm-actions">
          <button className="rsm-cancel" onClick={onCancel}>Cancel</button>
          <button className="rsm-roll" onClick={handleRoll}>Roll</button>
        </div>
      </div>
    </div>
  );
}
