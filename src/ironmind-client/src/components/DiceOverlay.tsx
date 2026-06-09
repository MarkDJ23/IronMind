import { useState } from 'react';
import type { MoveRequiredResponse, RollResult } from '../types/game';
import './DiceOverlay.css';

export type RollSubmission = {
  result: RollResult & { actionDie: number; challengeDice: [number, number] };
  commentary: string;
  notes: string[];
  momentumBurned?: number;
};

interface Props {
  move: MoveRequiredResponse;
  forwardBonus?: number;
  momentum: number;
  momentumMax: number;
  onSubmit: (submission: RollSubmission) => void;
  onBurnMomentum?: () => void;
  onCancel: () => void;
}

const STAT_LABELS: Record<string, string> = {
  edge: 'Edge', heart: 'Heart', iron: 'Iron', shadow: 'Shadow', wits: 'Wits',
  supply: 'Supply', any: 'Choose',
};

const OUTCOME_LABELS: Record<string, string> = {
  strong_hit: 'Strong Hit',
  weak_hit: 'Weak Hit',
  miss: 'Miss',
};

export function DiceOverlay({ move, forwardBonus = 0, momentum, onSubmit, onBurnMomentum, onCancel }: Props) {
  const [actionDie, setActionDie] = useState<number | null>(null);
  const [challenge1, setChallenge1] = useState<number | null>(null);
  const [challenge2, setChallenge2] = useState<number | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const [commentary, setCommentary] = useState('');

  const statValue = move.statValue;
  const bonus = forwardBonus;
  const actionScore = actionDie != null ? actionDie + statValue + bonus : null;

  const handleAutoRoll = () => {
    const d6 = Math.ceil(Math.random() * 6);
    const c1 = Math.ceil(Math.random() * 10);
    const c2 = Math.ceil(Math.random() * 10);
    setActionDie(d6);
    setChallenge1(c1);
    setChallenge2(c2);
    setManualMode(false);
  };

  const canSubmit = actionDie != null && challenge1 != null && challenge2 != null;

  const resolveOutcome = (score: number, c1: number, c2: number) => {
    const beats0 = score > c1;
    const beats1 = score > c2;
    return beats0 && beats1 ? 'strong_hit' : !beats0 && !beats1 ? 'miss' : 'weak_hit';
  };

  const currentOutcome = canSubmit
    ? resolveOutcome(actionScore!, challenge1!, challenge2!)
    : null;

  const isMatch = canSubmit && challenge1 === challenge2;

  const makeResult = (outcome: 'strong_hit' | 'weak_hit' | 'miss') => ({
    actionDie: actionDie!,
    challengeDice: [challenge1!, challenge2!] as [number, number],
    statValue,
    bonus,
    outcome,
    isMatch,
  });

  const handleSubmit = () => {
    if (!canSubmit || !currentOutcome) return;
    onSubmit({ result: makeResult(currentOutcome as 'strong_hit' | 'weak_hit' | 'miss'), commentary, notes: [] });
  };

  const canBurn = canSubmit
    && momentum > 0
    && currentOutcome !== 'strong_hit'
    && (momentum > challenge1! || momentum > challenge2!);

  const burnedOutcome = canBurn
    ? (momentum > challenge1! && momentum > challenge2! ? 'strong_hit' : 'weak_hit')
    : null;

  const handleBurn = () => {
    if (!canBurn || !burnedOutcome) return;
    onBurnMomentum?.();
    onSubmit({ result: makeResult(burnedOutcome), commentary, notes: [], momentumBurned: momentum });
  };

  return (
    <div className="dice-overlay" onClick={onCancel}>
      <div className="dice-panel" onClick={e => e.stopPropagation()}>
        <button className="dice-close" onClick={onCancel}>✕</button>

        <div className="dice-title">
          <span className="dice-move-name">{move.moveName}</span>
        </div>

        <div className="dice-stat-badge">
          <span className="dice-stat-label">{STAT_LABELS[move.stat] ?? move.stat}</span>
          <span className="dice-stat-value">{statValue}</span>
          {bonus > 0 && <span className="dice-bonus">+{bonus}</span>}
        </div>

        <div className="dice-area">
          {actionDie != null ? (
            <>
              <div className="dice-equation">
                <div className="die action-die">
                  <span className="die-label">d6</span>
                  <span className="die-value">{actionDie}</span>
                </div>
                <span className="dice-op">+</span>
                <div className="die stat-die">
                  <span className="die-label">{STAT_LABELS[move.stat]}</span>
                  <span className="die-value">{statValue}</span>
                </div>
                {bonus > 0 && <>
                  <span className="dice-op">+</span>
                  <div className="die stat-die">
                    <span className="die-label">Fwd</span>
                    <span className="die-value">{bonus}</span>
                  </div>
                </>}
                <span className="dice-op">=</span>
                <div className="die score-die">
                  <span className="die-value">{actionScore}</span>
                </div>
              </div>

              <div className="dice-challenge-row">
                <span className="dice-vs">vs</span>
                <div className={`die challenge-die${actionScore! > challenge1! ? ' beaten' : ' beats'}`}>
                  <span className="die-value">{challenge1}</span>
                </div>
                <div className={`die challenge-die${actionScore! > challenge2! ? ' beaten' : ' beats'}`}>
                  <span className="die-value">{challenge2}</span>
                </div>
              </div>

              {currentOutcome && (
                <div className={`dice-outcome dice-outcome--${currentOutcome}`}>
                  {OUTCOME_LABELS[currentOutcome]}
                  {isMatch && <span className="dice-match">Match!</span>}
                </div>
              )}
            </>
          ) : (
            <p className="dice-prompt">Roll the dice to determine your fate.</p>
          )}

          {manualMode && (
            <div className="dice-manual">
              <label>
                <span>d6</span>
                <input type="number" min={1} max={6} value={actionDie ?? ''} onChange={e => setActionDie(+e.target.value)} />
              </label>
              <label>
                <span>d10</span>
                <input type="number" min={1} max={10} value={challenge1 ?? ''} onChange={e => setChallenge1(+e.target.value)} />
              </label>
              <label>
                <span>d10</span>
                <input type="number" min={1} max={10} value={challenge2 ?? ''} onChange={e => setChallenge2(+e.target.value)} />
              </label>
            </div>
          )}
        </div>

        {canSubmit && (
          <textarea
            className="dice-commentary"
            value={commentary}
            onChange={e => setCommentary(e.target.value)}
            placeholder="Add context for how you approach this... (optional)"
            rows={2}
          />
        )}

        <div className="dice-actions">
          <button className="dice-btn dice-btn--manual" onClick={() => setManualMode(m => !m)}>
            {manualMode ? 'Auto' : '⚙'}
          </button>
          {canSubmit ? (
            <>
              <button className="dice-btn dice-btn--roll" onClick={handleAutoRoll}>Re-Roll</button>
              <button className="dice-btn dice-btn--submit" onClick={handleSubmit}>Submit Roll</button>
            </>
          ) : (
            <button className="dice-btn dice-btn--roll" onClick={handleAutoRoll}>Roll Dice</button>
          )}
          {canBurn && (
            <button className="dice-btn dice-btn--burn" onClick={handleBurn}>
              Burn ({momentum})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
