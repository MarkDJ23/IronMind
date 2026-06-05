import { useState, useEffect } from 'react';
import { login, forgotPassword } from '../services/auth';
import type { AuthResponse } from '../services/auth';
import './LoginPage.css';

interface Props {
  onLogin: (auth: AuthResponse) => void;
  onSignup: () => void;
}

export function LoginPage({ onLogin, onSignup }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [registrationOpen, setRegistrationOpen] = useState(false);

  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);

  useEffect(() => {
    fetch('/api/auth/config')
      .then(r => r.json())
      .then(d => setRegistrationOpen(d.registrationOpen))
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const auth = await login(email, password, rememberMe);
      onLogin(auth);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    setForgotLoading(true);
    try {
      await forgotPassword(forgotEmail);
      setForgotSent(true);
    } catch { /* always show success to not leak emails */ }
    setForgotSent(true);
    setForgotLoading(false);
  }

  if (forgotMode) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <h1 className="auth-title">IronMind</h1>
          <p className="auth-subtitle">Reset your password</p>
          <div className="auth-divider" />

          {forgotSent ? (
            <div className="auth-form" style={{ gap: 16, marginTop: 28 }}>
              <p className="auth-forgot-sent">If an account exists with that email, you'll receive a reset link. Check your inbox.</p>
              <button className="auth-submit" onClick={() => { setForgotMode(false); setForgotSent(false); }}>
                Back to Sign In
              </button>
            </div>
          ) : (
            <form className="auth-form" onSubmit={handleForgot}>
              <label className="auth-label">
                Email
                <input
                  className="auth-input"
                  type="email"
                  value={forgotEmail}
                  onChange={e => setForgotEmail(e.target.value)}
                  required
                  autoFocus
                  autoComplete="email"
                />
              </label>
              <button className="auth-submit" type="submit" disabled={forgotLoading}>
                {forgotLoading ? 'Sending...' : 'Send Reset Link'}
              </button>
              <button type="button" className="auth-link" style={{ marginTop: 8 }} onClick={() => setForgotMode(false)}>
                Back to Sign In
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1 className="auth-title">IronMind</h1>
        <p className="auth-subtitle">Sign in to continue your journey</p>
        <div className="auth-divider" />

        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="auth-label">
            Email
            <input
              className="auth-input"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoFocus
              autoComplete="email"
            />
          </label>

          <label className="auth-label">
            Password
            <input
              className="auth-input"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
          </label>

          <div className="auth-password-row">
            <label className="auth-remember">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={e => setRememberMe(e.target.checked)}
              />
              Remember me
            </label>
            <button type="button" className="auth-link" onClick={() => { setForgotMode(true); setForgotEmail(email); }}>
              Forgot password?
            </button>
          </div>

          {error && <p className="auth-error">{error}</p>}

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        {registrationOpen && (
          <p className="auth-switch">
            No account? <button className="auth-link" onClick={onSignup}>Create one</button>
          </p>
        )}
      </div>
    </div>
  );
}
