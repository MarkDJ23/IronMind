import { useState, useRef, useEffect } from 'react';
import type { MoveRequiredResponse, RollResult } from '../types/game';
import type { RollInitData } from './RollSetupModal';
import { MOVE_OUTCOMES } from '../data/moveOutcomes';
import { rollOracle, rollPayThePrice } from '../services/api';
import './InlineRollCard.css';

export type RollSubmission = {
  result: RollResult & { actionDie: number; challengeDice: [number, number] };
  commentary: string;
  notes: string[];
  momentumBurned?: number;
};

interface Props {
  move: MoveRequiredResponse;
  init: RollInitData;
  momentum: number;
  activeCombatCount?: number;
  activeCombatNames?: { name: string; rank: string }[];
  onSubmit: (submission: RollSubmission) => void;
  onSubmitOnly?: (submission: RollSubmission) => void;
  onBurnMomentum?: () => void;
  onMomentumAdd?: (delta: number) => void;
  onSupplyAdd?: (delta: number) => void;
  onHealthAdd?: (delta: number) => void;
  onSpiritAdd?: (delta: number) => void;
  onFollowUp?: (moveId: string, moveName: string, stat: string, statValue: number) => void;
  onOpenCombat?: () => void;
  onInitiativeChange?: (value: boolean) => void;
  onRevealDanger?: (onResult: (result: string) => void) => void;
  onFindOpportunity?: (onResult: (result: string) => void) => void;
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

export function InlineRollCard({ move, init, momentum, activeCombatCount = 0, activeCombatNames = [], onSubmit, onSubmitOnly, onBurnMomentum, onMomentumAdd, onSupplyAdd, onHealthAdd, onSpiritAdd, onFollowUp, onOpenCombat, onInitiativeChange, onRevealDanger, onFindOpportunity, onDismiss }: Props) {
  const [actionDie, setActionDie] = useState(init.actionDie);
  const [challenge1, setChallenge1] = useState(init.challenge1);
  const [challenge2, setChallenge2] = useState(init.challenge2);
  const [adds] = useState(init.adds);
  const [commentary, setCommentary] = useState('');
  const [notes, setNotes] = useState<string[]>([]);
  const [ptpResult, setPtpResult] = useState<string | null>(null);
  const [ptpRolling, setPtpRolling] = useState(false);
  const [ptpExtra, setPtpExtra] = useState<string | null>(null);
  const [delveOracleResult, setDelveOracleResult] = useState<string | null>(null);
  const [etfChoice, setEtfChoice] = useState<string | null>(null);
  const [clashChoice, setClashChoice] = useState<string | null>(null);
  const [fdChoice, setFdChoice] = useState<string | null>(null);
  const [applied, setApplied] = useState<Set<string>>(new Set());
  const [resupplyCount, setResupplyCount] = useState(0);
  const prevCombatCount = useRef(activeCombatCount);

  const statValue = move.statValue;
  const bonus = adds;
  const actionScore = actionDie + statValue + bonus;

  const resolveOutcome = (score: number, c1: number, c2: number) => {
    const beats0 = score > c1;
    const beats1 = score > c2;
    return beats0 && beats1 ? 'strong_hit' : !beats0 && !beats1 ? 'miss' : 'weak_hit';
  };

  const isRarity = !!init.isRarity;
  const rawOutcome = isRarity && actionDie === 6
    ? 'strong_hit' as const
    : resolveOutcome(actionScore, challenge1, challenge2);
  const isMatch = challenge1 === challenge2;
  const rarityEffect = isRarity
    ? actionDie === 6 ? 'auto_strong_hit'
      : actionDie === 5 && rawOutcome !== 'miss' ? 'momentum_bonus'
      : actionDie === 1 && rawOutcome === 'miss' ? 'backfire'
      : null
    : null;

  const [addedFoes, setAddedFoes] = useState<string[]>([]);

  useEffect(() => {
    if (activeCombatCount > prevCombatCount.current && activeCombatNames.length > 0) {
      const newFoes = activeCombatNames
        .slice(prevCombatCount.current)
        .map(f => `Added ${f.name} at ${f.rank} rank`);
      setAddedFoes(prev => [...prev, ...newFoes]);
      setNotes(prev => [...prev, ...newFoes]);
    }
    prevCombatCount.current = activeCombatCount;
  }, [activeCombatCount, activeCombatNames]);

  const makeResult = (outcome: 'strong_hit' | 'weak_hit' | 'miss') => ({
    actionDie,
    challengeDice: [challenge1, challenge2] as [number, number],
    statValue,
    bonus,
    outcome,
    isMatch,
    ...(isRarity ? { isRarity: true, rarityEffect: rarityEffect ?? undefined } : {}),
  });

  const handleReroll = () => {
    setActionDie(Math.ceil(Math.random() * 6));
    setChallenge1(Math.ceil(Math.random() * 10));
    setChallenge2(Math.ceil(Math.random() * 10));
    setPtpResult(null);
    setPtpExtra(null);
    setEtfChoice(null);
    setClashChoice(null);
    setFdChoice(null);
    setApplied(new Set());
    setResupplyCount(0);
    setCommentary('');
    setNotes([]);
    setAddedFoes([]);
    setBurnedMomentum(null);
  };

  const buildNotes = () => {
    const all = [...notes];
    if (etfChoice === 'momentum') all.unshift('Chose: +2 momentum');
    if (etfChoice === 'initiative') all.unshift('Chose: Take initiative');
    if (clashChoice === 'momentum') all.unshift('Chose: +1 momentum');
    if (clashChoice === 'harm') all.unshift('Chose: +1 harm');
    return all;
  };

  const handleSubmit = () => {
    onSubmit({ result: makeResult(currentOutcome), commentary, notes: buildNotes(), momentumBurned: burnedMomentum ?? undefined });
  };

  const [burnedMomentum, setBurnedMomentum] = useState<number | null>(null);
  const burned = burnedMomentum !== null;

  const canBurn = (() => {
    if (burned || momentum <= 0 || rawOutcome === 'strong_hit') return false;
    const burnedResult = resolveOutcome(momentum, challenge1, challenge2);
    if (rawOutcome === 'miss' && (burnedResult === 'weak_hit' || burnedResult === 'strong_hit')) return true;
    if (rawOutcome === 'weak_hit' && burnedResult === 'strong_hit') return true;
    return false;
  })();

  const effectiveScore = burned ? burnedMomentum : actionScore;
  const currentOutcome = resolveOutcome(effectiveScore, challenge1, challenge2);

  const handleBurn = () => {
    if (!canBurn || burned) return;
    setBurnedMomentum(momentum);
    onBurnMomentum?.();
    setPtpResult(null);
    setPtpExtra(null);
    setEtfChoice(null);
    setNotes(prev => [...prev, `Burned momentum (${momentum})`]);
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
          <div className={`irc-die irc-die--score${burned ? ' burned' : ''}`}>
            <span className="irc-die-val">{burned ? burnedMomentum : actionScore}</span>
          </div>
          <span className="irc-vs">vs</span>
          <div className={`irc-die irc-die--challenge${effectiveScore > challenge1 ? ' beaten' : ' beats'}`}>
            <span className="irc-die-val">{challenge1}</span>
          </div>
          <div className={`irc-die irc-die--challenge${effectiveScore > challenge2 ? ' beaten' : ' beats'}`}>
            <span className="irc-die-val">{challenge2}</span>
          </div>
        </div>

        <div className={`irc-outcome irc-outcome--${currentOutcome}`}>
          <div className="irc-outcome__label">
            {OUTCOME_LABELS[currentOutcome]}
            {isMatch && <span className="irc-match">Match!</span>}
            {rarityEffect === 'auto_strong_hit' && <span className="irc-rarity-effect">Rarity! Auto Strong Hit +1 momentum</span>}
            {rarityEffect === 'momentum_bonus' && <span className="irc-rarity-effect">Rarity +1 momentum</span>}
            {rarityEffect === 'backfire' && <span className="irc-rarity-backfire">Rarity backfires!</span>}
          </div>
          {(() => {
            const desc = MOVE_OUTCOMES.get(move.moveName.toLowerCase())?.[currentOutcome];
            if (!desc) return null;

            const statHandlers: Record<string, ((delta: number) => void) | undefined> = {
              momentum: onMomentumAdd,
              supply: onSupplyAdd,
              health: onHealthAdd,
              spirit: onSpiritAdd,
            };

            const applyEffect = (id: string, stat: string, delta: number, label: string) => {
              if (applied.has(id)) return;
              statHandlers[stat]?.(delta);
              setApplied(prev => new Set(prev).add(id));
              setNotes(prev => [...prev, label]);
            };

            const isFdMove = move.moveId === 'face_danger' && currentOutcome === 'weak_hit';

            const renderDesc = () => {
              const pattern = /(Pay the Price)|(Take \+(\d+) (momentum|health|spirit|supply))|([Ss]uffer -(\d+) (supply|momentum|health|spirit))|(Endure Harm \((\d+)\))|(Endure Stress \((\d+)\))|(-(\d+) (momentum|supply|health|spirit))|(lose initiative|Your foe has initiative|You have initiative|You retain initiative)|(Reveal a Danger)|(Find an Opportunity)/gi;
              const segments: React.ReactNode[] = [];
              let lastIndex = 0;
              let key = 0;
              let m;

              while ((m = pattern.exec(desc)) !== null) {
                if (m.index > lastIndex) segments.push(desc.slice(lastIndex, m.index));
                const matched = m[0];
                const id = `${m.index}:${matched}`;

                if (m[1]) {
                  segments.push(
                    <button key={key++} className="irc-ptp-link"
                      disabled={ptpRolling || (!!ptpResult && !isMatch)}
                      onClick={async (e) => {
                        e.stopPropagation();
                        setPtpRolling(true);
                        setPtpExtra(null);
                        try {
                          const result = await rollPayThePrice();
                          setPtpResult(result);
                          setNotes(prev => {
                            const filtered = prev.filter(n => !n.startsWith('Pay the Price:'));
                            return [...filtered, `Pay the Price: ${result}`];
                          });
                        } catch { setPtpResult('Failed to roll'); }
                        finally { setPtpRolling(false); }
                      }}>Pay the Price</button>
                  );
                } else if (m[2]) {
                  const amount = parseInt(m[3], 10);
                  const stat = m[4];
                  const done = applied.has(id);
                  segments.push(
                    <button key={key++} className="irc-ptp-link" disabled={done}
                      onClick={(e) => { e.stopPropagation(); applyEffect(id, stat, amount, `Took: +${amount} ${stat}`); }}>
                      {done ? `Took +${amount} ${stat}` : `Take +${amount} ${stat}`}
                    </button>
                  );
                } else if (m[5]) {
                  const amount = parseInt(m[6], 10);
                  const stat = m[7];
                  const isResupply = move.moveId === 'resupply' && currentOutcome === 'weak_hit';
                  if (isResupply) {
                    const maxTakes = 2;
                    segments.push(
                      <button key={key++} className="irc-ptp-link" disabled={resupplyCount >= maxTakes}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (resupplyCount < maxTakes) {
                            onMomentumAdd?.(-amount);
                            onSupplyAdd?.(1);
                            const newCount = resupplyCount + 1;
                            setResupplyCount(newCount);
                            setNotes(prev => {
                              const filtered = prev.filter(n => !n.startsWith('Resupply:'));
                              return [...filtered, `Resupply: +${newCount} supply, -${newCount} momentum`];
                            });
                          }
                        }}>
                        {resupplyCount >= maxTakes ? `Took +${resupplyCount} supply` : `Suffer -${amount} ${stat} [${resupplyCount}/${maxTakes}]`}
                      </button>
                    );
                  } else {
                    const done = applied.has(id);
                    segments.push(
                      <button key={key++} className="irc-ptp-link" disabled={done}
                        onClick={(e) => { e.stopPropagation(); applyEffect(id, stat, -amount, `Suffered: -${amount} ${stat}`); }}>
                        {done ? `Suffered -${amount} ${stat}` : `Suffer -${amount} ${stat}`}
                      </button>
                    );
                  }
                } else if (m[8]) {
                  const disabled = isFdMove ? !!fdChoice : applied.has(id);
                  const chose = isFdMove ? fdChoice === 'harm' : applied.has(id);
                  segments.push(
                    <button key={key++} className="irc-ptp-link" disabled={disabled}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isFdMove) { if (!fdChoice) { setFdChoice('harm'); onSubmitOnly?.({ result: makeResult(currentOutcome), commentary: '', notes: [...buildNotes(), 'Chose: Endure Harm (1)'], momentumBurned: burnedMomentum ?? undefined }); onFollowUp?.('endure_harm', 'Endure Harm', 'iron', move.statValue); } }
                        else { applyEffect(id, 'health', 0, 'Chose: Endure Harm'); onFollowUp?.('endure_harm', 'Endure Harm', 'iron', move.statValue); }
                      }}>
                      {chose ? 'Chose Endure Harm' : matched}
                    </button>
                  );
                } else if (m[10]) {
                  const disabled = isFdMove ? !!fdChoice : applied.has(id);
                  const chose = isFdMove ? fdChoice === 'stress' : applied.has(id);
                  segments.push(
                    <button key={key++} className="irc-ptp-link" disabled={disabled}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isFdMove) { if (!fdChoice) { setFdChoice('stress'); onSubmitOnly?.({ result: makeResult(currentOutcome), commentary: '', notes: [...buildNotes(), 'Chose: Endure Stress (1)'], momentumBurned: burnedMomentum ?? undefined }); onFollowUp?.('endure_stress', 'Endure Stress', 'heart', move.statValue); } }
                        else { applyEffect(id, 'spirit', 0, 'Chose: Endure Stress'); onFollowUp?.('endure_stress', 'Endure Stress', 'heart', move.statValue); }
                      }}>
                      {chose ? 'Chose Endure Stress' : matched}
                    </button>
                  );
                } else if (m[12]) {
                  const amount = parseInt(m[13], 10);
                  const stat = m[14];
                  if (isFdMove) {
                    const choiceKey = stat === 'momentum' ? 'momentum' : 'supply';
                    const chose = fdChoice === choiceKey;
                    segments.push(
                      <button key={key++} className="irc-ptp-link" disabled={!!fdChoice}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!fdChoice) { setFdChoice(choiceKey); statHandlers[stat]?.(-amount); setNotes(prev => [...prev, `Chose: -${amount} ${stat}`]); }
                        }}>
                        {chose ? `Took -${amount} ${stat}` : `-${amount} ${stat}`}
                      </button>
                    );
                  } else {
                    const done = applied.has(id);
                    segments.push(
                      <button key={key++} className="irc-ptp-link" disabled={done}
                        onClick={(e) => { e.stopPropagation(); applyEffect(id, stat, -amount, `Suffered: -${amount} ${stat}`); }}>
                        {done ? `Suffered -${amount} ${stat}` : `Suffer -${amount} ${stat}`}
                      </button>
                    );
                  }
                } else if (m[15]) {
                  const givesInit = /you have initiative|you retain initiative/i.test(matched);
                  const done = applied.has(id);
                  segments.push(
                    <button key={key++} className={`irc-ptp-link irc-initiative-link${givesInit ? ' irc-initiative--gain' : ' irc-initiative--lose'}`} disabled={done}
                      onClick={(e) => {
                        e.stopPropagation();
                        onInitiativeChange?.(givesInit);
                        setApplied(prev => new Set(prev).add(id));
                        setNotes(prev => [...prev, givesInit ? 'Initiative: Player' : 'Initiative: Foe']);
                      }}>
                      {done ? (givesInit ? 'Initiative: You' : 'Initiative: Foe') : matched}
                    </button>
                  );
                } else if (m[16]) {
                  const done = applied.has(id);
                  segments.push(
                    <button key={key++} className="irc-ptp-link" disabled={done} onClick={(e) => {
                      e.stopPropagation();
                      onRevealDanger?.((result) => {
                        setDelveOracleResult(result);
                        setApplied(prev => new Set(prev).add(id));
                        setNotes(prev => [...prev, result]);
                      });
                    }}>{done ? 'Danger Revealed' : 'Reveal a Danger'}</button>
                  );
                } else if (m[17]) {
                  const done = applied.has(id);
                  segments.push(
                    <button key={key++} className="irc-ptp-link" disabled={done} onClick={(e) => {
                      e.stopPropagation();
                      onFindOpportunity?.((result) => {
                        setDelveOracleResult(result);
                        setApplied(prev => new Set(prev).add(id));
                        setNotes(prev => [...prev, result]);
                      });
                    }}>{done ? 'Opportunity Found' : 'Find an Opportunity'}</button>
                  );
                }
                lastIndex = m.index + matched.length;
              }
              if (lastIndex < desc.length) segments.push(desc.slice(lastIndex));
              return segments;
            };

            return (
              <>
                <p className="irc-outcome-desc">{renderDesc()}</p>
                {ptpResult && (
                  <div className="irc-ptp-result">
                    {ptpResult}
                    {onFollowUp && /\bharmful\b/i.test(ptpResult) && (
                      <button className="irc-ptp-link irc-ptp-followup" onClick={(e) => {
                        e.stopPropagation();
                        onSubmitOnly?.({ result: makeResult(currentOutcome), commentary, notes: buildNotes(), momentumBurned: burnedMomentum ?? undefined });
                        onFollowUp('endure_harm', 'Endure Harm', 'iron', move.statValue);
                      }}>Endure Harm</button>
                    )}
                    {onFollowUp && /\bstressful\b/i.test(ptpResult) && (
                      <button className="irc-ptp-link irc-ptp-followup" onClick={(e) => {
                        e.stopPropagation();
                        onSubmitOnly?.({ result: makeResult(currentOutcome), commentary, notes: buildNotes(), momentumBurned: burnedMomentum ?? undefined });
                        onFollowUp('endure_stress', 'Endure Stress', 'heart', move.statValue);
                      }}>Endure Stress</button>
                    )}
                    {/action and theme/i.test(ptpResult) && !ptpExtra && (
                      <button className="irc-ptp-link irc-ptp-followup" onClick={async (e) => {
                        e.stopPropagation();
                        try {
                          const [action, theme] = await Promise.all([
                            rollOracle('action_and_theme_action'),
                            rollOracle('action_and_theme_theme'),
                          ]);
                          const result = `Action: ${action.result} / Theme: ${theme.result}`;
                          setPtpExtra(result);
                          setCommentary(prev => prev ? `${prev}\n${result}` : result);
                        } catch {
                          setPtpExtra('Failed to roll');
                        }
                      }}>Roll Action + Theme</button>
                    )}
                    {ptpExtra && <div className="irc-ptp-extra">{ptpExtra}</div>}
                  </div>
                )}
                {delveOracleResult && (
                  <div className="irc-ptp-result">{delveOracleResult}</div>
                )}
              </>
            );
          })()}
        </div>

        {move.moveId === 'enter_the_fray' && currentOutcome === 'strong_hit' && (
          <div className="irc-etf-info">
            {activeCombatCount === 0 && onOpenCombat && (
              <button className="irc-etf-btn" onClick={onOpenCombat}>Add foes in Combat tab</button>
            )}
          </div>
        )}

        {move.moveId === 'enter_the_fray' && currentOutcome === 'weak_hit' && !etfChoice && (
          <div className="irc-etf-choice">
            <span className="irc-etf-label">Weak hit — choose one:</span>
            <div className="irc-etf-buttons">
              <button className="irc-etf-btn" onClick={() => {
                setEtfChoice('momentum');
                onMomentumAdd?.(2);
              }}>+2 Momentum</button>
              <button className="irc-etf-btn" onClick={() => {
                setEtfChoice('initiative');
              }}>Take Initiative</button>
            </div>
            {activeCombatCount === 0 && onOpenCombat && (
              <button className="irc-etf-btn" onClick={onOpenCombat}>Add foes in Combat tab</button>
            )}
          </div>
        )}

        {move.moveId === 'enter_the_fray' && currentOutcome === 'weak_hit' && etfChoice && (
          <div className="irc-etf-info">
            {etfChoice === 'momentum' ? 'Chose: +2 momentum' : 'Chose: Take initiative'}
            {activeCombatCount === 0 && onOpenCombat && (
              <button className="irc-etf-btn" onClick={onOpenCombat}>Add foes in Combat tab</button>
            )}
          </div>
        )}

        {move.moveId === 'enter_the_fray' && currentOutcome === 'miss' && activeCombatCount === 0 && onOpenCombat && (
          <div className="irc-etf-info">
            <button className="irc-etf-btn" onClick={onOpenCombat}>Add foes in Combat tab</button>
          </div>
        )}

        {move.moveId === 'clash' && currentOutcome === 'strong_hit' && !clashChoice && (
          <div className="irc-etf-choice">
            <span className="irc-etf-label">Strong hit — choose one:</span>
            <div className="irc-etf-buttons">
              <button className="irc-etf-btn" onClick={() => {
                setClashChoice('momentum');
                onMomentumAdd?.(1);
              }}>+1 Momentum</button>
              <button className="irc-etf-btn" onClick={() => {
                setClashChoice('harm');
              }}>+1 Harm</button>
            </div>
          </div>
        )}

        {move.moveId === 'clash' && currentOutcome === 'strong_hit' && clashChoice && (
          <div className="irc-etf-info">
            {clashChoice === 'momentum' ? 'Chose: +1 momentum' : 'Chose: +1 harm'}
          </div>
        )}

        {addedFoes.length > 0 && (
          <div className="irc-etf-info">
            {addedFoes.map((foe, i) => <div key={i}>{foe}</div>)}
          </div>
        )}

        <textarea
          className="irc-commentary"
          value={commentary}
          onChange={e => setCommentary(e.target.value)}
          placeholder="Add context... (optional)"
          rows={1}
        />

        <div className="irc-actions">
          <button className="irc-btn irc-btn--reroll" onClick={handleReroll}>Re-Roll</button>
          {onSubmitOnly && (
            <button className="irc-btn irc-btn--submit-only" onClick={() => onSubmitOnly({ result: makeResult(currentOutcome), commentary, notes: buildNotes() })}>Submit</button>
          )}
          <button className="irc-btn irc-btn--submit" onClick={handleSubmit}>{onSubmitOnly ? 'Submit & Continue' : 'Submit'}</button>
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
