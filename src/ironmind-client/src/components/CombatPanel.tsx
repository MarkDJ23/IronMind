import { useState } from 'react';
import type { ProgressTrack } from '../types/game';
import { createProgressTrack, tickProgress, deleteProgressTrack } from '../services/api';
import type { PaletteMove } from './MovePalette';
import './CombatPanel.css';

const RANKS = ['troublesome', 'dangerous', 'formidable', 'extreme', 'epic'] as const;

interface Props {
  campaignId: string;
  combatants: ProgressTrack[];
  playerHasInitiative: boolean | null;
  onUpdate: () => void;
  onEndFight?: (progress: number) => void;
  onRollMove?: (move: PaletteMove, statValue: number) => void;
  onInitiativeToggle?: (value: boolean) => void;
}

export function CombatPanel({ campaignId, combatants, playerHasInitiative, onUpdate, onEndFight, onRollMove, onInitiativeToggle }: Props) {
  const [name, setName] = useState('');
  const [rank, setRank] = useState('dangerous');

  const handleAdd = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    await createProgressTrack(campaignId, { type: 'combat', name: trimmed, rank });
    setName('');
    onUpdate();
  };

  const handleTick = async (trackId: string, ticks?: number) => {
    await tickProgress(campaignId, trackId, ticks);
    onUpdate();
  };

  const handleRemove = async (trackId: string) => {
    await deleteProgressTrack(campaignId, trackId);
    onUpdate();
  };

  const fireMove = (id: string, moveName: string, stat: string, statValue: number, validStats?: { stat: string; when: string }[]) => {
    if (!onRollMove) return;
    onRollMove({ id, name: moveName, stat, trigger: '', validStats }, statValue);
  };

  const inCombat = combatants.length > 0;

  return (
    <div className="combat-panel">
      <div className="combat-add">
        <input
          className="combat-add__name"
          value={name}
          onChange={e => setName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') handleAdd(); }}
          placeholder="Foe name..."
        />
        <div className="combat-add__row">
          <select
            className="combat-add__rank"
            value={rank}
            onChange={e => setRank(e.target.value)}
          >
            {RANKS.map(r => (
              <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>
            ))}
          </select>
          <button className="combat-add__btn" onClick={handleAdd} disabled={!name.trim()}>Add Foe</button>
        </div>
      </div>

      {inCombat && (() => {
        const hasInit = playerHasInitiative !== false;
        const variant = hasInit ? 'player' : 'foe';
        return (
          <div className={`combat-initiative combat-initiative--${variant}`}>
            <div className="combat-initiative__toggle" onClick={() => onInitiativeToggle?.(!hasInit)} title="Click to toggle initiative">
              <span className="combat-initiative__dot" />
              <span className="combat-initiative__label">
                {hasInit ? 'You have initiative' : 'Foe has initiative'}
              </span>
            </div>
            <div className="combat-initiative__moves">
              {hasInit ? (
                <>
                  <button className="combat-initiative__btn" onClick={() => fireMove('strike', 'Strike', 'iron', 0, [
                    { stat: 'iron', when: 'Close quarters' },
                    { stat: 'edge', when: 'Ranged' },
                  ])}>Strike</button>
                  <button className="combat-initiative__btn" onClick={() => fireMove('secure_an_advantage', 'Secure an Advantage', 'any', 0)}>Secure Adv.</button>
                </>
              ) : (
                <>
                  <button className="combat-initiative__btn" onClick={() => fireMove('clash', 'Clash', 'iron', 0, [
                    { stat: 'iron', when: 'Close quarters' },
                    { stat: 'edge', when: 'Ranged' },
                  ])}>Clash</button>
                  <button className="combat-initiative__btn" onClick={() => fireMove('face_danger', 'Face Danger', 'any', 0)}>Face Danger</button>
                  <button className="combat-initiative__btn" onClick={() => fireMove('secure_an_advantage', 'Secure an Advantage', 'any', 0)}>Secure Adv.</button>
                </>
              )}
            </div>
          </div>
        );
      })()}

      {combatants.length === 0 ? (
        <p className="combat-empty">Add foes to begin combat, or use /combat in chat.</p>
      ) : (
        <div className="combat-list">
          {combatants.map(foe => {
            const boxes = Math.floor(foe.progress / 4);
            const ticks = foe.progress % 4;
            return (
              <div key={foe.id ?? foe.name} className="combat-foe">
                <div className="combat-foe__header">
                  <span className="combat-foe__name">{foe.name}</span>
                  <span className="combat-foe__rank">{foe.rank}</span>
                  {foe.id && (
                    <button className="combat-foe__remove" onClick={() => handleRemove(foe.id!)} title="Remove foe">✕</button>
                  )}
                </div>
                <div className="combat-foe__bar">
                  {Array.from({ length: 10 }, (_, i) => (
                    <div
                      key={i}
                      className={`combat-box${i < boxes ? ' filled' : i === boxes && ticks > 0 ? ' partial' : ''}`}
                    />
                  ))}
                </div>
                <div className="combat-foe__actions">
                  <span className="combat-foe__progress">{boxes}/10</span>
                  {foe.id && (
                    <div className="combat-foe__marks">
                      <button className="combat-foe__mark" onClick={() => handleTick(foe.id!, -8)}>-2</button>
                      <button className="combat-foe__mark" onClick={() => handleTick(foe.id!, -4)}>-1</button>
                      <button className="combat-foe__mark" onClick={() => handleTick(foe.id!, 4)}>+1</button>
                      <button className="combat-foe__mark" onClick={() => handleTick(foe.id!, 8)}>+2</button>
                      {onEndFight && (
                        <button className="combat-foe__end" onClick={() => onEndFight(foe.progress)}>End</button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
