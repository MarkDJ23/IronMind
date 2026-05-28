import { useEffect, useState, useCallback } from 'react';
import type { TokenUsage } from '../services/api';
import { fetchContextMemory, patchContextMemory, fetchUsage, addOpusExchanges, type UsageInfo } from '../services/api';
import type { UserInfo } from '../services/auth';
import { AccountSettings } from './AccountSettings';
import './SettingsPanel.css';

export type UiSize = 'normal' | 'large' | 'xl';

const SIZE_KEY  = 'ironmind-ui-size';
const MODEL_KEY = 'ironmind-model';

export const DEFAULT_MODEL = 'claude-sonnet-4-6';

export function loadUiSize(): UiSize {
  return (localStorage.getItem(SIZE_KEY) as UiSize) ?? 'normal';
}

export function applyUiSize(size: UiSize) {
  if (size === 'normal') {
    document.documentElement.removeAttribute('data-ui-size');
  } else {
    document.documentElement.setAttribute('data-ui-size', size);
  }
  localStorage.setItem(SIZE_KEY, size);
}

export function loadModel(): string {
  return localStorage.getItem(MODEL_KEY) ?? DEFAULT_MODEL;
}

export function saveModel(m: string) {
  localStorage.setItem(MODEL_KEY, m);
}

interface Props {
  size: UiSize;
  onSizeChange: (s: UiSize) => void;
  model: string;
  onModelChange: (m: string) => void;
  tokenUsage: TokenUsage;
  campaignId?: string | null;
  authUser?: UserInfo | null;
  onAuthUserUpdate?: (patch: Partial<UserInfo>) => void;
  onLogout?: () => void;
  onClose: () => void;
}

const SIZES: { value: UiSize; label: string; sample: string }[] = [
  { value: 'normal',  label: 'Normal',      sample: 'Aa' },
  { value: 'large',   label: 'Large',       sample: 'Aa' },
  { value: 'xl',      label: 'Extra Large', sample: 'Aa' },
];

const MODELS = [
  { id: 'claude-sonnet-4-6',         label: 'Sonnet 4.6', note: 'Recommended' },
  { id: 'claude-opus-4-5',           label: 'Opus 4.5',   note: 'Premium' },
  { id: 'claude-opus-4-6',           label: 'Opus 4.6',   note: 'Premium' },
  { id: 'claude-opus-4-7',           label: 'Opus 4.7',   note: 'Premium · Latest' },
];

function fmtN(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

function ContextMemoryModal({ campaignId, onClose }: { campaignId: string; onClose: () => void }) {
  const [lore, setLore] = useState<string | null>(null);
  const [recap, setRecap] = useState<string | null>(null);
  const [loreOriginal, setLoreOriginal] = useState('');
  const [recapOriginal, setRecapOriginal] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLoading(true);
    fetchContextMemory(campaignId)
      .then(mem => {
        setLore(mem.establishedLore);
        setRecap(mem.recentRecap);
        setLoreOriginal(mem.establishedLore);
        setRecapOriginal(mem.recentRecap);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [campaignId]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const loreDirty = lore !== null && lore !== loreOriginal;
  const recapDirty = recap !== null && recap !== recapOriginal;
  const hasDirty = loreDirty || recapDirty;

  const handleSave = useCallback(async () => {
    if (!hasDirty) return;
    setSaving(true);
    try {
      const patch: { establishedLore?: string; recentRecap?: string } = {};
      if (loreDirty) patch.establishedLore = lore!;
      if (recapDirty) patch.recentRecap = recap!;
      await patchContextMemory(campaignId, patch);
      if (loreDirty) setLoreOriginal(lore!);
      if (recapDirty) setRecapOriginal(recap!);
    } catch { /* ignore */ }
    setSaving(false);
  }, [campaignId, lore, recap, loreDirty, recapDirty, hasDirty]);

  return (
    <div className="settings-overlay context-memory-overlay" onClick={onClose}>
      <div className="context-memory-panel" onClick={e => e.stopPropagation()}>
        <div className="settings-header">
          <span className="settings-title">Context Memory</span>
          <button className="settings-close" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="settings-section">
          <div className="settings-label">Established Lore</div>
          <p className="settings-hint">Permanent facts Claude always remembers. Append-only — add new lines, avoid removing entries.</p>
          {loading ? (
            <span className="settings-token-empty">Loading...</span>
          ) : (
            <textarea
              className="settings-textarea"
              value={lore ?? ''}
              onChange={e => setLore(e.target.value)}
              rows={8}
              placeholder="No established lore yet. Play through a scene to generate, or add facts manually."
            />
          )}
        </div>

        <div className="settings-section">
          <div className="settings-label">Recent Recap</div>
          <p className="settings-hint">Rolling summary of the latest scene. Replaced automatically on each scene end.</p>
          {loading ? (
            <span className="settings-token-empty">Loading...</span>
          ) : (
            <textarea
              className="settings-textarea"
              value={recap ?? ''}
              onChange={e => setRecap(e.target.value)}
              rows={8}
              placeholder="No recap yet. Play through a scene to generate, or write one manually."
            />
          )}
        </div>

        {hasDirty && (
          <button
            className="settings-save-btn"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save Context Memory'}
          </button>
        )}
      </div>
    </div>
  );
}

export function SettingsPanel({ size, onSizeChange, model, onModelChange, tokenUsage, campaignId, authUser, onAuthUserUpdate, onLogout, onClose }: Props) {
  const [accountOpen, setAccountOpen] = useState(false);
  const [contextMemoryOpen, setContextMemoryOpen] = useState(false);
  const [usage, setUsage] = useState<UsageInfo | null>(null);
  const [addingOpus, setAddingOpus] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  useEffect(() => {
    if (!campaignId) return;
    fetchUsage(campaignId).then(setUsage).catch(() => {});
  }, [campaignId]);

  const handleAddOpus = useCallback(async (count: number) => {
    if (!campaignId) return;
    setAddingOpus(true);
    try {
      await addOpusExchanges(campaignId, count);
      const updated = await fetchUsage(campaignId);
      setUsage(updated);
    } catch { /* ignore */ }
    setAddingOpus(false);
  }, [campaignId]);

  const isOpusModel = model.includes('opus');

  const totalTokens = tokenUsage.input + tokenUsage.output;

  return (
    <div className="settings-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="Settings">
      <div className="settings-panel" onClick={e => e.stopPropagation()}>
        <div className="settings-header">
          <span className="settings-title">Settings</span>
          <button className="settings-close" onClick={onClose} aria-label="Close settings">✕</button>
        </div>

        {authUser && (
          <div className="settings-section">
            <div className="settings-label">Account</div>
            <div className="settings-account">
              <div className="settings-account-row">
                <span className="settings-account-email">{authUser.email}</span>
                <span className={`settings-tier-badge tier-${authUser.isAdmin ? 'admin' : authUser.tier}`}>
                  {authUser.isAdmin ? 'admin' : authUser.tier}
                </span>
              </div>
              {authUser.displayName && (
                <div className="settings-account-name">{authUser.displayName}</div>
              )}
              <div className="settings-account-meta">
                {authUser.tier === 'free' && (
                  <span>{authUser.freeExchangesUsed} / 30 free exchanges used</span>
                )}
                {authUser.tier === 'storyteller' && (
                  <span>{authUser.opusExchangesBalance} Opus exchanges remaining</span>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="settings-section">
          <div className="settings-label">Text Size</div>
          <div className="settings-size-options">
            {SIZES.map(s => (
              <button
                key={s.value}
                className={`settings-size-btn ${size === s.value ? 'active' : ''}`}
                onClick={() => onSizeChange(s.value)}
                aria-pressed={size === s.value}
              >
                <span className="settings-size-sample" style={{ fontSize: s.value === 'normal' ? 15 : s.value === 'large' ? 19 : 23 }}>
                  {s.sample}
                </span>
                <span className="settings-size-label">{s.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="settings-section">
          <div className="settings-label">AI Model</div>
          <div className="settings-model-grid">
            {MODELS.map(m => (
              <button
                key={m.id}
                className={`settings-model-btn ${model === m.id ? 'active' : ''}`}
                onClick={() => onModelChange(m.id)}
                aria-pressed={model === m.id}
              >
                <span className="settings-model-label">{m.label}</span>
                <span className="settings-model-note">{m.note}</span>
              </button>
            ))}
          </div>
        </div>

        {campaignId && usage && (
          <div className="settings-section">
            <div className="settings-label">Usage & Billing</div>
            <div className="settings-usage-grid">
              <div className="settings-usage-stat">
                <span className="settings-usage-val">{usage.sonnetExchangesUsed}</span>
                <span className="settings-usage-key">Sonnet</span>
              </div>
              <div className="settings-usage-stat">
                <span className="settings-usage-val">{usage.opusExchangesUsed}</span>
                <span className="settings-usage-key">Opus used</span>
              </div>
              <div className={`settings-usage-stat${usage.opusBalance === 0 && isOpusModel ? ' warn' : ''}`}>
                <span className="settings-usage-val">{usage.opusBalance}</span>
                <span className="settings-usage-key">Opus left</span>
              </div>
            </div>
            {isOpusModel && usage.opusBalance === 0 && (
              <p className="settings-usage-warn">No Opus exchanges remaining. Requests will use Sonnet.</p>
            )}
            <div className="settings-pack-row">
              <span className="settings-pack-label">Add Opus exchanges:</span>
              {[50, 100, 200].map(n => (
                <button
                  key={n}
                  className="settings-pack-btn"
                  onClick={() => handleAddOpus(n)}
                  disabled={addingOpus}
                >
                  +{n}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="settings-section">
          <div className="settings-label">Session Tokens</div>
          {totalTokens === 0 ? (
            <span className="settings-token-empty">No API calls this session</span>
          ) : (
            <div className="settings-token-row">
              <div className="settings-token-chip">
                <span className="settings-token-chip-label">In</span>
                <span className="settings-token-chip-val">{fmtN(tokenUsage.input)}</span>
              </div>
              <div className="settings-token-chip">
                <span className="settings-token-chip-label">Out</span>
                <span className="settings-token-chip-val">{fmtN(tokenUsage.output)}</span>
              </div>
              <div className="settings-token-chip settings-token-total">
                <span className="settings-token-chip-label">Total</span>
                <span className="settings-token-chip-val">{fmtN(totalTokens)}</span>
              </div>
            </div>
          )}
          <div className="settings-account-actions">
            {authUser && (
              <button className="settings-account-btn" onClick={() => setAccountOpen(true)}>Account Settings</button>
            )}
            {onLogout && (
              <button className="settings-logout-btn" onClick={onLogout}>Sign Out</button>
            )}
          </div>
        </div>

        {campaignId && (
          <div className="settings-section">
            <button
              className="settings-account-btn settings-context-btn"
              onClick={() => setContextMemoryOpen(true)}
            >
              Context Memory
            </button>
          </div>
        )}

        <p className="settings-note">
          Changes apply immediately and are saved for your next visit.
        </p>
      </div>

      {accountOpen && authUser && (
        <AccountSettings
          user={authUser}
          onUpdated={(patch) => onAuthUserUpdate?.(patch)}
          onClose={() => setAccountOpen(false)}
        />
      )}

      {contextMemoryOpen && campaignId && (
        <ContextMemoryModal
          campaignId={campaignId}
          onClose={() => setContextMemoryOpen(false)}
        />
      )}
    </div>
  );
}
