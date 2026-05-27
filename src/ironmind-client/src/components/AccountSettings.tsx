import { useState, useEffect } from 'react';
import { changePassword, changeEmail, changeDisplayName } from '../services/api';
import type { UserInfo } from '../services/auth';
import './AccountSettings.css';

interface Props {
  user: UserInfo;
  onUpdated: (patch: Partial<UserInfo>) => void;
  onClose: () => void;
}

export function AccountSettings({ user, onUpdated, onClose }: Props) {
  const [tab, setTab] = useState<'profile' | 'email' | 'password'>('profile');
  const [displayName, setDisplayName] = useState(user.displayName ?? '');
  const [newEmail, setNewEmail] = useState(user.email);
  const [emailPassword, setEmailPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  async function handleProfile(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setSuccess(null); setSaving(true);
    try {
      await changeDisplayName(displayName);
      onUpdated({ displayName: displayName || null });
      setSuccess('Display name updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally { setSaving(false); }
  }

  async function handleEmail(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setSuccess(null);
    if (!newEmail.trim()) { setError('Email is required.'); return; }
    setSaving(true);
    try {
      await changeEmail(newEmail.trim(), emailPassword);
      onUpdated({ email: newEmail.trim().toLowerCase() });
      setSuccess('Email updated.');
      setEmailPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally { setSaving(false); }
  }

  async function handlePassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setSuccess(null);
    if (newPassword.length < 8) { setError('New password must be at least 8 characters.'); return; }
    if (newPassword !== confirmPassword) { setError('Passwords do not match.'); return; }
    setSaving(true);
    try {
      await changePassword(currentPassword, newPassword);
      setSuccess('Password changed.');
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally { setSaving(false); }
  }

  function switchTab(t: typeof tab) {
    setTab(t); setError(null); setSuccess(null);
  }

  return (
    <div className="acct-overlay" onClick={onClose}>
      <div className="acct-panel" onClick={e => e.stopPropagation()}>
        <div className="acct-header">
          <span className="acct-title">Account Settings</span>
          <button className="acct-close" onClick={onClose}>✕</button>
        </div>

        <div className="acct-tabs">
          <button className={`acct-tab${tab === 'profile' ? ' active' : ''}`} onClick={() => switchTab('profile')}>Profile</button>
          <button className={`acct-tab${tab === 'email' ? ' active' : ''}`} onClick={() => switchTab('email')}>Email</button>
          <button className={`acct-tab${tab === 'password' ? ' active' : ''}`} onClick={() => switchTab('password')}>Password</button>
        </div>

        {tab === 'profile' && (
          <form className="acct-form" onSubmit={handleProfile}>
            <label className="acct-label">
              Display Name
              <input className="acct-input" type="text" value={displayName} onChange={e => setDisplayName(e.target.value)} autoFocus />
            </label>
            {error && <p className="acct-error">{error}</p>}
            {success && <p className="acct-success">{success}</p>}
            <button className="acct-submit" type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
          </form>
        )}

        {tab === 'email' && (
          <form className="acct-form" onSubmit={handleEmail}>
            <label className="acct-label">
              New Email
              <input className="acct-input" type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} autoFocus />
            </label>
            <label className="acct-label">
              Current Password
              <input className="acct-input" type="password" value={emailPassword} onChange={e => setEmailPassword(e.target.value)} autoComplete="current-password" />
            </label>
            {error && <p className="acct-error">{error}</p>}
            {success && <p className="acct-success">{success}</p>}
            <button className="acct-submit" type="submit" disabled={saving}>{saving ? 'Saving...' : 'Update Email'}</button>
          </form>
        )}

        {tab === 'password' && (
          <form className="acct-form" onSubmit={handlePassword}>
            <label className="acct-label">
              Current Password
              <input className="acct-input" type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} autoFocus autoComplete="current-password" />
            </label>
            <label className="acct-label">
              New Password
              <input className="acct-input" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} autoComplete="new-password" />
            </label>
            <label className="acct-label">
              Confirm New Password
              <input className="acct-input" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} autoComplete="new-password" />
            </label>
            {error && <p className="acct-error">{error}</p>}
            {success && <p className="acct-success">{success}</p>}
            <button className="acct-submit" type="submit" disabled={saving}>{saving ? 'Saving...' : 'Change Password'}</button>
          </form>
        )}
      </div>
    </div>
  );
}
