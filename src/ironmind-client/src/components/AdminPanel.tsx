import { useState, useEffect } from 'react';
import {
  fetchAllUsers, fetchAdminStats, fetchRegistrationStatus,
  setUserTier, adjustUserOpus, setUserAdmin, deleteUser,
  setRegistrationOpen,
  type AdminUser, type AdminStats,
} from '../services/api';
import './AdminPanel.css';

interface Props {
  onBack: () => void;
}

export function AdminPanel({ onBack }: Props) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [regOpen, setRegOpen] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);
  const [togglingReg, setTogglingReg] = useState(false);

  useEffect(() => {
    Promise.all([
      fetchAllUsers().then(setUsers),
      fetchAdminStats().then(setStats),
      fetchRegistrationStatus().then(setRegOpen),
    ])
      .catch(() => setError('Failed to load admin data'))
      .finally(() => setLoading(false));
  }, []);

  async function handleTierChange(userId: string, tier: string) {
    try {
      await setUserTier(userId, tier);
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, tier } : u));
    } catch { /* ignore */ }
  }

  async function handleOpusAdjust(userId: string, delta: number) {
    try {
      await adjustUserOpus(userId, delta);
      setUsers(prev => prev.map(u =>
        u.id === userId ? { ...u, opusExchangesBalance: u.opusExchangesBalance + delta } : u
      ));
    } catch { /* ignore */ }
  }

  async function handleAdminToggle(userId: string, isAdmin: boolean) {
    try {
      await setUserAdmin(userId, isAdmin);
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, isAdmin } : u));
    } catch { /* ignore */ }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await deleteUser(deleteTarget.id);
      setUsers(prev => prev.filter(u => u.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch { /* ignore */ }
  }

  async function handleRegToggle() {
    if (regOpen === null) return;
    setTogglingReg(true);
    try {
      const next = !regOpen;
      await setRegistrationOpen(next);
      setRegOpen(next);
    } catch { /* ignore */ }
    setTogglingReg(false);
  }

  function formatTokens(n: number): string {
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
    if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K';
    return n.toString();
  }

  if (loading) {
    return (
      <div className="admin-panel">
        <div className="admin-panel__inner">
          <p className="admin-muted">Loading admin data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-panel">
      <div className="admin-panel__inner">
        <header className="admin-panel__header">
          <button className="admin-panel__back" onClick={onBack}>&larr; Back</button>
          <h1 className="admin-panel__title">Admin Console</h1>
        </header>

        {error && <p className="admin-error">{error}</p>}

        {stats && (
          <section className="admin-section">
            <h2 className="admin-section__title">System</h2>
            <div className="admin-stats-grid">
              <div className="admin-stat-card">
                <span className="admin-stat-value">{stats.totalUsers}</span>
                <span className="admin-stat-label">Users</span>
              </div>
              <div className="admin-stat-card">
                <span className="admin-stat-value">{stats.activeCampaigns}</span>
                <span className="admin-stat-label">Campaigns</span>
              </div>
              <div className="admin-stat-card">
                <span className="admin-stat-value">{stats.totalExchanges}</span>
                <span className="admin-stat-label">Exchanges</span>
              </div>
              <div className="admin-stat-card">
                <span className="admin-stat-value">{formatTokens(stats.totalInputTokens + stats.totalOutputTokens)}</span>
                <span className="admin-stat-label">Tokens</span>
              </div>
            </div>
          </section>
        )}

        <section className="admin-section">
          <h2 className="admin-section__title">Settings</h2>
          <div className="admin-setting-row">
            <div className="admin-setting-info">
              <span className="admin-setting-name">Registration</span>
              <span className="admin-setting-desc">
                {regOpen ? 'New users can sign up' : 'Sign up is disabled'}
              </span>
            </div>
            <button
              className={`admin-toggle${regOpen ? ' on' : ''}`}
              onClick={handleRegToggle}
              disabled={togglingReg || regOpen === null}
            >
              <span className="admin-toggle-knob" />
            </button>
          </div>
        </section>

        <section className="admin-section">
          <h2 className="admin-section__title">Users ({users.length})</h2>

          {users.length === 0 && (
            <p className="admin-muted">No users registered yet.</p>
          )}

          <div className="admin-user-list">
            {users.map(u => (
              <div key={u.id} className="admin-user-card">
                <div className="admin-user-top">
                  <div className="admin-user-info">
                    <span className="admin-user-email">{u.email}</span>
                    {u.displayName && <span className="admin-user-name">{u.displayName}</span>}
                    {u.isAdmin && <span className="admin-badge admin-badge--admin">admin</span>}
                  </div>
                  <button
                    className="admin-user-delete"
                    onClick={() => setDeleteTarget(u)}
                    title="Delete user"
                  >&#10005;</button>
                </div>

                <div className="admin-user-stats">
                  <span className="admin-stat-inline">Exchanges: {u.freeExchangesUsed}</span>
                  <span className="admin-stat-inline">Opus: {u.opusExchangesBalance}</span>
                </div>

                <div className="admin-user-actions">
                  <select
                    className="admin-tier-select"
                    value={u.tier}
                    onChange={e => handleTierChange(u.id, e.target.value)}
                  >
                    <option value="free">Free</option>
                    <option value="adventurer">Adventurer</option>
                    <option value="storyteller">Storyteller</option>
                    <option value="admin">Admin</option>
                  </select>

                  <div className="admin-opus-controls">
                    <button className="admin-opus-btn" onClick={() => handleOpusAdjust(u.id, -1)}>-1</button>
                    <button className="admin-opus-btn" onClick={() => handleOpusAdjust(u.id, 5)}>+5</button>
                    <button className="admin-opus-btn" onClick={() => handleOpusAdjust(u.id, 10)}>+10</button>
                  </div>

                  <label className="admin-admin-toggle">
                    <input
                      type="checkbox"
                      checked={u.isAdmin}
                      onChange={e => handleAdminToggle(u.id, e.target.checked)}
                    />
                    Admin
                  </label>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {deleteTarget && (
        <div className="admin-modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="admin-modal" onClick={e => e.stopPropagation()}>
            <div className="admin-modal__title">Delete User</div>
            <p className="admin-modal__text">
              Permanently delete <strong>{deleteTarget.email}</strong> and all their campaigns, characters, and messages?
            </p>
            <div className="admin-modal__actions">
              <button className="admin-modal__cancel" onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button className="admin-modal__confirm" onClick={handleDelete}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
