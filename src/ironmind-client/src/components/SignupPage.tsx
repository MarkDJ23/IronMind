import { useState } from 'react';
import { register } from '../services/auth';
import type { AuthResponse } from '../services/auth';
import './LoginPage.css';

const TOS_TEXT = `IronMind RPG Terms of Service

Last Updated: 06/04/2026

By using IronMind RPG, you agree to be bound by these Terms. If you do not agree, do not use the service. You must be at least 13 years old to use IronMind RPG.

IronMind RPG is an AI-assisted roleplaying and storytelling platform. AI-generated content may be inaccurate, inconsistent, offensive, or unexpected. Users should not rely on IronMind RPG for factual, legal, medical, financial, or safety-critical information.

You retain ownership of the content you create. By submitting content, you grant IronMind RPG a non-exclusive license to store, process, and display that content for operating the service.

IronMind RPG generates content using third-party AI systems and does not guarantee accuracy, consistency, completeness, historical correctness, or rules correctness.

Certain features may require a paid subscription or usage credits. Payments are non-refundable. Subscriptions automatically renew until canceled.

IronMind RPG is provided on an "as available" basis. We do not guarantee continuous uptime, error-free operation, or permanent storage of campaign data.

To the maximum extent permitted by law, IronMind RPG and its operators shall not be liable for lost profits, lost data, business interruption, or indirect or consequential damages. Your use of IronMind RPG is at your own risk.

IronMind RPG is based on Ironsworn, created by Shawn Tomkin, used under the Creative Commons Attribution 4.0 International license (CC BY 4.0).

These Terms are governed by the laws of the Province of Ontario, Canada. We may update these Terms from time to time. Continued use after changes constitutes acceptance.

Contact: FaustianLabs@gmail.com`;

const PRIVACY_TEXT = `IronMind RPG Privacy Policy

Last Updated: 06/04/2026

We collect account information (email, authentication info), campaign data (characters, messages, journal entries), usage information (login activity, feature usage), and payment information processed by third-party providers such as Stripe. We do not store your full credit card information.

We use your information to operate IronMind RPG, save campaigns, generate AI content, provide support, improve the service, prevent abuse, and process payments.

Campaign content may be sent to Anthropic for AI processing. Under Anthropic's API usage policy, data sent through their API is not used to train their models.

IronMind RPG uses browser local storage for authentication. We do not use tracking cookies or third-party advertising cookies.

We take reasonable measures to protect your information. In the event of a data breach, we will notify affected users via email within 72 hours.

If you publish content publicly, it may be visible to other users. You are responsible for information you choose to make public.

You may request deletion of your account and all associated data by contacting us. We will process deletion requests within 30 days.

If you are located in the EU, EEA, UK, or another jurisdiction with data protection laws, you may have additional rights regarding your personal data, including the right to access, correct, or delete your information.

IronMind RPG is not intended for children under 13. We do not knowingly collect personal information from children under 13.

We may update this Privacy Policy from time to time. Continued use after changes constitutes acceptance.

Contact: FaustianLabs@gmail.com`;

interface Props {
  onRegister: (auth: AuthResponse) => void;
  onLogin: () => void;
}

export function SignupPage({ onRegister, onLogin }: Props) {
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [agreementStep, setAgreementStep] = useState<0 | 1 | 2>(0);
  const [tosAccepted, setTosAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  const BLOCKED_WORDS = [
    'fuck', 'shit', 'ass', 'bitch', 'cunt', 'dick', 'cock', 'pussy',
    'nigger', 'nigga', 'faggot', 'retard', 'whore', 'slut',
    'nazi', 'hitler', 'rape', 'pedo', 'molest',
  ];

  function validateDisplayName(name: string): string | null {
    const trimmed = name.trim();
    if (trimmed.length < 2) return 'Display name must be at least 2 characters';
    if (trimmed.length > 30) return 'Display name must be 30 characters or less';
    if (!/^[a-zA-Z0-9 _\-'.]+$/.test(trimmed)) return 'Display name contains invalid characters';
    const lower = trimmed.toLowerCase().replace(/[^a-z]/g, '');
    if (BLOCKED_WORDS.some(w => lower.includes(w))) return 'Display name contains inappropriate language';
    return null;
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const nameError = validateDisplayName(displayName);
    if (nameError) {
      setError(nameError);
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match');
      return;
    }

    setTosAccepted(false);
    setPrivacyAccepted(false);
    setAgreementStep(1);
  }

  async function handleFinalRegister() {
    setLoading(true);
    setError(null);
    try {
      const auth = await register(email, password, displayName.trim());
      onRegister(auth);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
      setAgreementStep(0);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1 className="auth-title">IronMind</h1>
        <p className="auth-subtitle">Create your account</p>
        <div className="auth-divider" />

        <form className="auth-form" onSubmit={handleFormSubmit}>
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
            Display Name
            <input
              className="auth-input"
              type="text"
              value={displayName}
              onChange={e => setDisplayName(e.target.value)}
              required
              autoComplete="name"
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
              minLength={8}
              autoComplete="new-password"
            />
          </label>

          <label className="auth-label">
            Confirm Password
            <input
              className="auth-input"
              type="password"
              value={confirm}
              onChange={e => setConfirm(e.target.value)}
              required
              autoComplete="new-password"
            />
          </label>

          {error && <p className="auth-error">{error}</p>}

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="auth-switch">
          Already have an account? <button className="auth-link" onClick={onLogin}>Sign in</button>
        </p>
      </div>

      {agreementStep > 0 && (
        <div className="agreement-overlay" onClick={() => setAgreementStep(0)}>
          <div className="agreement-modal" onClick={e => e.stopPropagation()}>
            <div className="agreement-header">
              <span className="agreement-step">{agreementStep} of 2</span>
              <h2 className="agreement-title">
                {agreementStep === 1 ? 'Terms of Service' : 'Privacy Policy'}
              </h2>
              <button className="agreement-close" onClick={() => setAgreementStep(0)}>✕</button>
            </div>

            <div className="agreement-body">
              {agreementStep === 1 ? TOS_TEXT : PRIVACY_TEXT}
            </div>

            <div className="agreement-footer">
              <label className="agreement-checkbox">
                <input
                  type="checkbox"
                  checked={agreementStep === 1 ? tosAccepted : privacyAccepted}
                  onChange={e => {
                    if (agreementStep === 1) setTosAccepted(e.target.checked);
                    else setPrivacyAccepted(e.target.checked);
                  }}
                />
                {agreementStep === 1
                  ? 'I have read and agree to the Terms of Service'
                  : 'I have read and agree to the Privacy Policy'}
              </label>

              <div className="agreement-actions">
                <button
                  className="agreement-btn agreement-btn--back"
                  onClick={() => setAgreementStep(agreementStep === 2 ? 1 : 0)}
                >
                  {agreementStep === 1 ? 'Cancel' : 'Back'}
                </button>
                <button
                  className="agreement-btn agreement-btn--next"
                  disabled={
                    (agreementStep === 1 && !tosAccepted) ||
                    (agreementStep === 2 && !privacyAccepted) ||
                    loading
                  }
                  onClick={() => {
                    if (agreementStep === 1) setAgreementStep(2);
                    else handleFinalRegister();
                  }}
                >
                  {agreementStep === 1 ? 'Next' : loading ? 'Creating...' : 'I Agree — Create Account'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
