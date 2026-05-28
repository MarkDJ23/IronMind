import { useState, useEffect } from 'react';
import {
  fetchOracles, rollOracle, askOracle,
  type OracleSummary, type OracleRollResult, type AskOracleResult,
} from '../services/api';
import './OraclePanel.css';

interface Props {
  includeDelve: boolean;
}

type ResultEntry = {
  id: number;
  type: 'roll' | 'ask';
  tableName?: string;
  roll: number;
  result: string;
};

const LIKELIHOODS = [
  { value: 'almost_certain', label: 'Almost Certain', threshold: '11+' },
  { value: 'likely', label: 'Likely', threshold: '26+' },
  { value: 'fifty_fifty', label: '50/50', threshold: '51+' },
  { value: 'unlikely', label: 'Unlikely', threshold: '76+' },
  { value: 'small_chance', label: 'Small Chance', threshold: '91+' },
];

let nextResultId = 0;

export function OraclePanel({ includeDelve }: Props) {
  const [tables, setTables] = useState<OracleSummary[]>([]);
  const [results, setResults] = useState<ResultEntry[]>([]);
  const [rolling, setRolling] = useState(false);
  const [tab, setTab] = useState<'tables' | 'ask'>('ask');

  useEffect(() => {
    fetchOracles(includeDelve).then(setTables).catch(() => {});
  }, [includeDelve]);

  const categories = [...new Set(tables.map(t => t.category))];
  const grouped = categories.map(cat => ({
    category: cat,
    tables: tables.filter(t => t.category === cat),
  }));

  async function handleRoll(tableId: string) {
    if (rolling) return;
    setRolling(true);
    try {
      const res: OracleRollResult = await rollOracle(tableId);
      setResults(prev => [{
        id: nextResultId++,
        type: 'roll' as const,
        tableName: res.tableName,
        roll: res.roll,
        result: res.result,
      }, ...prev].slice(0, 20));
    } catch { /* ignore */ }
    setRolling(false);
  }

  async function handleAsk(likelihood: string) {
    if (rolling) return;
    setRolling(true);
    try {
      const res: AskOracleResult = await askOracle(likelihood);
      const label = LIKELIHOODS.find(l => l.value === likelihood)?.label ?? likelihood;
      setResults(prev => [{
        id: nextResultId++,
        type: 'ask' as const,
        tableName: label,
        roll: res.roll,
        result: res.answer ? 'Yes' : 'No',
      }, ...prev].slice(0, 20));
    } catch { /* ignore */ }
    setRolling(false);
  }

  return (
    <div className="oracle-panel">
      <div className="oracle-tabs">
        <button
          className={`oracle-tab${tab === 'ask' ? ' active' : ''}`}
          onClick={() => setTab('ask')}
        >
          Ask
        </button>
        <button
          className={`oracle-tab${tab === 'tables' ? ' active' : ''}`}
          onClick={() => setTab('tables')}
        >
          Tables
        </button>
      </div>

      <div className="oracle-body">
        {tab === 'ask' && (
          <div className="oracle-ask">
            {LIKELIHOODS.map(l => (
              <button
                key={l.value}
                className="oracle-ask-btn"
                disabled={rolling}
                onClick={() => handleAsk(l.value)}
              >
                <span className="oracle-ask-label">{l.label}</span>
                <span className="oracle-ask-threshold">{l.threshold}</span>
              </button>
            ))}
          </div>
        )}

        {tab === 'tables' && (
          <div className="oracle-tables">
            {grouped.map(g => (
              <div key={g.category} className="oracle-group">
                <div className="oracle-group-name">{g.category}</div>
                {g.tables.map(t => (
                  <button
                    key={t.id}
                    className="oracle-table-btn"
                    disabled={rolling}
                    onClick={() => handleRoll(t.id)}
                  >
                    {t.name}
                    {t.isDelve && <span className="oracle-delve-tag">Delve</span>}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      {results.length > 0 && (
        <div className="oracle-results">
          <div className="oracle-results-header">
            <span className="oracle-results-title">Results</span>
            <button className="oracle-clear-all" onClick={() => setResults([])}>Clear All</button>
          </div>
          {results.map(r => (
            <div key={r.id} className={`oracle-result${r.type === 'ask' ? (r.result === 'Yes' ? ' yes' : ' no') : ''}`}>
              <span className="oracle-result-table">{r.tableName}</span>
              <span className="oracle-result-roll">[{r.roll}]</span>
              <span className="oracle-result-text">{r.result}</span>
              <button
                className="oracle-result-clear"
                onClick={() => setResults(prev => prev.filter(x => x.id !== r.id))}
                title="Remove"
              >✕</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
