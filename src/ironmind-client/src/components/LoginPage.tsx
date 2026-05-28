import { useState, useEffect } from 'react';
import { login } from '../services/auth';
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

          <label className="auth-remember">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={e => setRememberMe(e.target.checked)}
            />
            Remember me
          </label>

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
