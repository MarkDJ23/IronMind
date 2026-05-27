import type { ChatMessage } from '../types/game';
import './MessageBubble.css';

const OUTCOME_LABELS = {
  strong_hit: 'Strong Hit',
  weak_hit: 'Weak Hit',
  miss: 'Miss',
};

export function MessageBubble({ message }: { message: ChatMessage }) {
  const { role, content, rollResult } = message;
  return (
    <div className={`bubble-wrap ${role}`}>
      {rollResult && (
        <div className={`roll-result ${rollResult.outcome}`}>
          <span className="roll-outcome">{OUTCOME_LABELS[rollResult.outcome]}{rollResult.isMatch ? ' (Match!)' : ''}</span>
          <span className="roll-dice">
            [{rollResult.actionDie} + {rollResult.statValue} + {rollResult.bonus}] vs [{rollResult.challengeDice[0]}, {rollResult.challengeDice[1]}]
          </span>
        </div>
      )}
      <div className={`bubble ${role}`}>
        {content.split('\n').map((line, i) => (
          <p key={i}>{line || ' '}</p>
        ))}
      </div>
    </div>
  );
}
