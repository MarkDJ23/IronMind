export interface UserInfo {
  id: string;
  email: string;
  displayName: string | null;
  tier: string;
  isAdmin: boolean;
  freeExchangesUsed: number;
  opusExchangesBalance: number;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  user: UserInfo;
}

let accessToken: string | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;

const TOKEN_KEY = 'ironmind-refresh-token';

function getRefreshToken(): string | null {
  return localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY);
}

function storeTokens(auth: AuthResponse, persist?: boolean) {
  accessToken = auth.accessToken;
  if (persist === true) {
    localStorage.setItem(TOKEN_KEY, auth.refreshToken);
    sessionStorage.removeItem(TOKEN_KEY);
  } else if (persist === false) {
    sessionStorage.setItem(TOKEN_KEY, auth.refreshToken);
    localStorage.removeItem(TOKEN_KEY);
  } else {
    const storage = localStorage.getItem(TOKEN_KEY) ? localStorage : sessionStorage;
    storage.setItem(TOKEN_KEY, auth.refreshToken);
  }
  scheduleRefresh(auth.expiresAt);
}

function clearTokens() {
  accessToken = null;
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  if (refreshTimer) {
    clearTimeout(refreshTimer);
    refreshTimer = null;
  }
}

function scheduleRefresh(expiresAt: string) {
  if (refreshTimer) clearTimeout(refreshTimer);
  const ms = new Date(expiresAt).getTime() - Date.now() - 60_000;
  if (ms > 0) {
    refreshTimer = setTimeout(() => { refreshTokens().catch(() => {}); }, ms);
  }
}

export function getAccessToken(): string | null {
  return accessToken;
}

export async function register(email: string, password: string, displayName?: string, rememberMe = true): Promise<AuthResponse> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, displayName }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Registration failed');
  }
  const auth: AuthResponse = await res.json();
  storeTokens(auth, rememberMe);
  return auth;
}

export async function login(email: string, password: string, rememberMe = true): Promise<AuthResponse> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Login failed');
  }
  const auth: AuthResponse = await res.json();
  storeTokens(auth, rememberMe);
  return auth;
}

export async function refreshTokens(): Promise<AuthResponse | null> {
  const token = getRefreshToken();
  if (!token) return null;

  const res = await fetch('/api/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: token }),
  });
  if (!res.ok) {
    clearTokens();
    return null;
  }
  const auth: AuthResponse = await res.json();
  storeTokens(auth);
  return auth;
}

export async function fetchMe(): Promise<UserInfo> {
  const res = await fetch('/api/auth/me', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error('Failed to fetch user info');
  return res.json();
}

export async function forgotPassword(email: string): Promise<void> {
  await fetch('/api/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(email: string, token: string, newPassword: string): Promise<void> {
  const res = await fetch('/api/auth/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, token, newPassword }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Password reset failed');
  }
}

export async function logout() {
  const token = accessToken;
  clearTokens();
  if (token) {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch { /* best-effort */ }
  }
}
