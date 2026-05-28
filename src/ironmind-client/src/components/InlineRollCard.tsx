import { useState } from 'react';
import type { MoveRequiredResponse, RollResult } from '../types/game';
import type { RollInitData } from './RollSetupModal';
import './InlineRollCard.css';

export type RollSubmission = {
  result: RollResult & { actionDie: number; challengeDice: [number, number] };
  commentary: string;
};

interface Props {
  move: MoveRequiredResponse;
  init: RollInitData;
  momentum: number;
  onSubmit: (submission: RollSubmission) => void;
  onBurnMomentum?: () => void;
  onDismiss: () => void;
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

export function InlineRollCard({ move, init, momentum, onSubmit, onBurnMomentum, onDismiss }: Props) {
  const [actionDie, setActionDie] = useState(init.actionDie);
  const [challenge1, setChallenge1] = useState(init.challenge1);
  const [challenge2, setChallenge2] = useState(init.challenge2);
  const [adds] = useState(init.adds);
  const [commentary, setCommentary] = useState('');

  const statValue = move.statValue;
  const bonus = adds;
  const actionScore = actionDie + statValue + bonus;

  const resolveOutcome = (score: number, c1: number, c2: number) => {
    const beats0 = score > c1;
    const beats1 = score > c2;
    return beats0 && beats1 ? 'strong_hit' : !beats0 && !beats1 ? 'miss' : 'weak_hit';
  };

  const currentOutcome = resolveOutcome(actionScore, challenge1, challenge2);
  const isMatch = challenge1 === challenge2;

  const makeResult = (outcome: 'strong_hit' | 'weak_hit' | 'miss') => ({
    actionDie,
    challengeDice: [challenge1, challenge2] as [number, number],
    statValue,
    bonus,
    outcome,
    isMatch,
  });

  const handleReroll = () => {
    setActionDie(Math.ceil(Math.random() * 6));
    setChallenge1(Math.ceil(Math.random() * 10));
    setChallenge2(Math.ceil(Math.random() * 10));
  };

  const handleSubmit = () => {
    onSubmit({ result: makeResult(currentOutcome), commentary });
  };

  const canBurn = momentum > 0
    && currentOutcome !== 'strong_hit'
    && (momentum > challenge1 || momentum > challenge2);

  const burnedOutcome = canBurn
    ? (momentum > challenge1 && momentum > challenge2 ? 'strong_hit' : 'weak_hit')
    : null;

  const handleBurn = () => {
    if (!canBurn || !burnedOutcome) return;
    onBurnMomentum?.();
    onSubmit({ result: makeResult(burnedOutcome), commentary });
  };

  return (
    <div className="irc">
      <div className="irc-header">
        <span className="irc-move">{move.moveName}</span>
        <div className="irc-stat">
          <span className="irc-stat-name">{STAT_LABELS[move.stat] ?? move.stat}</span>
          <span className="irc-stat-val">{statValue}</span>
          {bonus > 0 && <span className="irc-fwd">+{bonus}</span>}
        </div>
        <button className="irc-dismiss" onClick={onDismiss} title="Dismiss">✕</button>
      </div>

      <div className="irc-result">
        <div className="irc-dice-row">
          <div className="irc-die irc-die--action">
            <span className="irc-die-label">d6</span>
            <span className="irc-die-val">{actionDie}</span>
          </div>
          <span className="irc-op">+</span>
          <div className="irc-die">
            <span className="irc-die-label">{STAT_LABELS[move.stat]}</span>
            <span className="irc-die-val">{statValue}</span>
          </div>
          {bonus > 0 && <>
            <span className="irc-op">+</span>
            <div className="irc-die">
              <span className="irc-die-label">Adds</span>
              <span className="irc-die-val">{bonus}</span>
            </div>
          </>}
          <span className="irc-op">=</span>
          <div className="irc-die irc-die--score">
            <span className="irc-die-val">{actionScore}</span>
          </div>
          <span className="irc-vs">vs</span>
          <div className={`irc-die irc-die--challenge${actionScore > challenge1 ? ' beaten' : ' beats'}`}>
            <span className="irc-die-val">{challenge1}</span>
          </div>
          <div className={`irc-die irc-die--challenge${actionScore > challenge2 ? ' beaten' : ' beats'}`}>
            <span className="irc-die-val">{challenge2}</span>
          </div>
        </div>

        <div className={`irc-outcome irc-outcome--${currentOutcome}`}>
          {OUTCOME_LABELS[currentOutcome]}
          {isMatch && <span className="irc-match">Match!</span>}
        </div>

        <textarea
          className="irc-commentary"
          value={commentary}
          onChange={e => setCommentary(e.target.value)}
          placeholder="Add context... (optional)"
          rows={1}
        />

        <div className="irc-actions">
          <button className="irc-btn irc-btn--reroll" onClick={handleReroll}>Re-Roll</button>
          <button className="irc-btn irc-btn--submit" onClick={handleSubmit}>Submit</button>
          {canBurn && (
            <button className="irc-btn irc-btn--burn" onClick={handleBurn}>
              Burn ({momentum})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
