import { useState } from 'react';
import { sendFeedback } from '../services/api';
import './LoginPage.css';

const CATEGORIES = ['Bug Report', 'Feature Request', 'General Feedback'] as const;

interface Props {
  onClose: () => void;
}

export function FeedbackModal({ onClose }: Props) {
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    if (!message.trim()) return;
    setSending(true);
    setError(null);
    try {
      await sendFeedback(message.trim(), category);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="agreement-overlay" onClick={onClose}>
      <div className="agreement-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 440 }}>
        <div className="agreement-header">
          <h2 className="agreement-title">Send Feedback</h2>
          <button className="agreement-close" onClick={onClose}>✕</button>
        </div>

        <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {sent ? (
            <div className="auth-forgot-sent">
              Feedback sent — thank you! We'll review it shortly.
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', gap: 6 }}>
                {CATEGORIES.map(c => (
                  <button
                    key={c}
                    onClick={() => setCategory(c)}
                    style={{
                      flex: 1,
                      padding: '6px 8px',
                      fontSize: 'var(--text-xs)',
                      fontWeight: category === c ? 700 : 500,
                      fontFamily: 'inherit',
                      border: `1px solid ${category === c ? 'var(--accent-dim)' : 'var(--border)'}`,
                      borderRadius: 4,
                      background: category === c ? 'var(--accent-bg)' : 'var(--surface-raise)',
                      color: category === c ? 'var(--accent)' : 'var(--text-muted)',
                      cursor: 'pointer',
                    }}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <textarea
                className="narrate-input"
                placeholder="Describe the issue or suggestion..."
                value={message}
                onChange={e => setMessage(e.target.value)}
                rows={5}
                autoFocus
              />

              {error && <p className="auth-error">{error}</p>}
            </>
          )}
        </div>

        <div className="agreement-footer" style={{ paddingTop: 0 }}>
          <div className="agreement-actions">
            <button className="agreement-btn agreement-btn--back" onClick={onClose}>
              {sent ? 'Close' : 'Cancel'}
            </button>
            {!sent && (
              <button
                className="agreement-btn agreement-btn--next"
                disabled={sending || !message.trim()}
                onClick={handleSubmit}
              >
                {sending ? 'Sending...' : 'Send Feedback'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
