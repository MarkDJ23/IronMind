import type {
  CharacterState,
  GameStateResponse,
  MoveRequiredResponse,
  RollRequest,
  StateDiffEvent,
  CampaignSummary,
  CreateCampaignRequest,
  PublishSettings,
} from '../types/game';
import { getAccessToken, refreshTokens } from './auth';

// Game endpoints now under /api/campaigns/{campaignId}/game
function gameBase(campaignId: string) {
  return `/api/campaigns/${campaignId}/game`;
}

async function authFetch(url: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  const token = getAccessToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  let res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    const refreshed = await refreshTokens();
    if (refreshed) {
      headers.set('Authorization', `Bearer ${refreshed.accessToken}`);
      res = await fetch(url, { ...init, headers });
    }
  }
  return res;
}

export async function fetchState(campaignId: string): Promise<GameStateResponse> {
  const res = await authFetch(`${gameBase(campaignId)}/state`);
  if (!res.ok) throw new Error('Failed to fetch game state');
  return res.json();
}

export type TokenUsage = { input: number; output: number };

export type StreamCallbacks = {
  onText: (chunk: string) => void;
  onState: (state: StateDiffEvent) => void;
  onUsage?: (usage: TokenUsage) => void;
  onFollowUpMove?: (move: MoveRequiredResponse) => void;
  onModelDowngrade?: (model: string) => void;
  onSpendWarning?: (warning: string) => void;
  onJournalUpdated?: () => void;
  onDone: () => void;
  onError: (err: string) => void;
};

/**
 * Send a player message. If a move triggers, returns MoveRequiredResponse.
 * If Claude narrates directly (no move), streams via callbacks and returns null.
 */
export async function sendMessage(
  campaignId: string,
  content: string,
  callbacks: StreamCallbacks,
  model?: string,
): Promise<MoveRequiredResponse | null> {
  let res: Response;
  try {
    res = await authFetch(`${gameBase(campaignId)}/message`, {
      method: 'POST',
      headers: buildHeaders(model),
      body: JSON.stringify({ content }),
    });
  } catch {
    callbacks.onError('Network error');
    return null;
  }

  if (!res.ok) {
    if (res.status === 402) {
      try {
        const body = await res.json();
        callbacks.onError(body.error ?? 'Exchange limit reached.');
      } catch {
        callbacks.onError('Exchange limit reached.');
      }
    } else {
      callbacks.onError('Server error');
    }
    return null;
  }

  const contentType = res.headers.get('Content-Type') ?? '';

  if (contentType.includes('application/json')) {
    const data = await res.json();
    return data as MoveRequiredResponse;
  }

  // SSE stream — no move triggered, Claude narrates directly
  await consumeStream(res, callbacks);
  return null;
}

export async function sendRoll(campaignId: string, req: RollRequest, callbacks: StreamCallbacks, model?: string): Promise<void> {
  let res: Response;
  try {
    res = await authFetch(`${gameBase(campaignId)}/roll`, {
      method: 'POST',
      headers: buildHeaders(model),
      body: JSON.stringify(req),
    });
  } catch {
    callbacks.onError('Network error');
    return;
  }

  if (!res.ok || !res.body) {
    if (res.status === 402) {
      try {
        const body = await res.json();
        callbacks.onError(body.error ?? 'Exchange limit reached.');
      } catch {
        callbacks.onError('Exchange limit reached.');
      }
    } else {
      callbacks.onError('Server error');
    }
    return;
  }

  await consumeStream(res, callbacks);
}

export async function patchCharacter(
  campaignId: string,
  patch: { health?: number; spirit?: number; supply?: number; momentum?: number; conditions?: string[]; failureProgress?: number; experienceEarned?: number }
): Promise<CharacterState> {
  const res = await authFetch(`${gameBase(campaignId)}/character`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  return res.json();
}

export async function patchLocation(campaignId: string, location: string): Promise<void> {
  await authFetch(`${gameBase(campaignId)}/location`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ location }),
  });
}

export async function resetSession(campaignId: string): Promise<void> {
  await authFetch(`${gameBase(campaignId)}/reset`, { method: 'POST' });
}

export async function createThreat(campaignId: string, name: string, category: string): Promise<{ id: string; name: string; category: string; menace: number }> {
  const res = await authFetch(`${gameBase(campaignId)}/threats`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, category }),
  });
  if (!res.ok) throw new Error('Failed to create threat');
  return res.json();
}

export async function advanceThreat(campaignId: string, threatId: string): Promise<{ roll: number; result: string; isMatch: boolean; preventable: boolean; menaceBoxes: number; menace: number; achieved: boolean }> {
  const res = await authFetch(`${gameBase(campaignId)}/threats/${threatId}/advance`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to advance threat');
  return res.json();
}

export async function resolveThreat(campaignId: string, threatId: string): Promise<void> {
  await authFetch(`${gameBase(campaignId)}/threats/${threatId}/resolve`, { method: 'POST' });
}

export async function takeHiatus(campaignId: string): Promise<{ activeThreats: string[] }> {
  const res = await authFetch(`${gameBase(campaignId)}/hiatus`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to take hiatus');
  return res.json();
}

export async function clearCampaign(campaignId: string): Promise<void> {
  await authFetch(`${gameBase(campaignId)}/clear`, { method: 'POST' });
}

export async function exportCampaign(campaignId: string): Promise<void> {
  const res = await authFetch(`${gameBase(campaignId)}/export`);
  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition');
  const match = disposition?.match(/filename="?([^"]+)"?/);
  const fileName = match?.[1] ?? 'campaign-export.json';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function sendFeedback(message: string, category: string): Promise<void> {
  const res = await authFetch('/api/auth/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, category }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Failed to send feedback');
  }
}

export async function truncateMessages(campaignId: string, deleteCount: number): Promise<{ ok: boolean; error?: string }> {
  const res = await authFetch(`${gameBase(campaignId)}/messages/truncate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deleteCount }),
  });
  if (!res.ok) {
    try {
      const body = await res.json();
      return { ok: false, error: body.error ?? 'Edit failed.' };
    } catch {
      return { ok: false, error: 'Edit failed.' };
    }
  }
  return { ok: true };
}

async function consumeStream(res: Response, callbacks: StreamCallbacks): Promise<void> {
  if (!res.body) { callbacks.onError('No response body'); return; }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    for (const event of events) {
      if (!event.trim()) continue;
      const lines = event.split('\n');
      const eventType = lines.find(l => l.startsWith('event:'))?.slice('event:'.length).trim();
      // SSE multi-line data: join all "data:" lines with \n, strip only the leading space the spec adds
      const dataLines = lines.filter(l => l.startsWith('data:'));
      const data = dataLines.map(l => l.slice('data:'.length).replace(/^ /, '')).join('\n');

      if (eventType === 'text') {
        callbacks.onText(data);
      } else if (eventType === 'state') {
        try { callbacks.onState(JSON.parse(data)); } catch { /* ignore parse errors */ }
      } else if (eventType === 'usage') {
        try { callbacks.onUsage?.(JSON.parse(data)); } catch { /* ignore parse errors */ }
      } else if (eventType === 'followUpMove') {
        try { callbacks.onFollowUpMove?.(JSON.parse(data)); } catch { /* ignore parse errors */ }
      } else if (eventType === 'modelDowngrade') {
        callbacks.onModelDowngrade?.(data);
      } else if (eventType === 'spendWarning') {
        callbacks.onSpendWarning?.(data);
      } else if (eventType === 'journalUpdated') {
        callbacks.onJournalUpdated?.();
      } else if (eventType === 'done') {
        callbacks.onDone();
      }
    }
  }
}

function buildHeaders(model?: string): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (model) headers['X-Claude-Model'] = model;
  return headers;
}

// Journal endpoints
export interface JournalTrack {
  id: string;
  type: string;
  name: string;
  rank: string;
  progress: number;
}

export interface CharacterAsset {
  name: string;
  abilities: boolean[];
  essence: number;
}

export interface BondEntry {
  name: string;
  bonded: boolean;
}

export interface CompletedVow {
  id: string;
  name: string;
  rank: string;
  progress: number;
  outcome: string | null;
}

export interface JournalData {
  description: string;
  inventory: string;
  notes: string;
  assets: CharacterAsset[];
  bonds: BondEntry[];
  experienceEarned: number;
  experienceSpent: number;
  progressTracks: JournalTrack[];
  completedVows: CompletedVow[];
}

export async function fetchJournal(campaignId: string): Promise<JournalData> {
  const res = await authFetch(`${gameBase(campaignId)}/journal`);
  if (!res.ok) throw new Error('Failed to fetch journal');
  return res.json();
}

export async function patchJournal(
  campaignId: string,
  patch: {
    description?: string;
    inventory?: string;
    notes?: string;
    assets?: CharacterAsset[];
    bonds?: BondEntry[];
    experienceEarned?: number;
    experienceSpent?: number;
  }
): Promise<void> {
  await authFetch(`${gameBase(campaignId)}/journal`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
}

export async function createProgressTrack(
  campaignId: string,
  req: { type: string; name: string; rank: string; theme?: string; domain?: string }
): Promise<JournalTrack> {
  const res = await authFetch(`${gameBase(campaignId)}/progress`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  });
  if (!res.ok) throw new Error('Failed to create progress track');
  return res.json();
}

export async function tickProgress(
  campaignId: string,
  trackId: string,
  ticks?: number
): Promise<{ progress: number }> {
  const res = await authFetch(`${gameBase(campaignId)}/progress/${trackId}/tick`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticks: ticks ?? 0 }),
  });
  if (!res.ok) throw new Error('Failed to tick progress');
  return res.json();
}

export async function setProgress(
  campaignId: string,
  trackId: string,
  progress: number,
  rank?: string
): Promise<{ progress: number; rank?: string }> {
  const res = await authFetch(`${gameBase(campaignId)}/progress/${trackId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ progress, rank }),
  });
  if (!res.ok) throw new Error('Failed to set progress');
  return res.json();
}

export async function deleteProgressTrack(
  campaignId: string,
  trackId: string
): Promise<void> {
  await authFetch(`${gameBase(campaignId)}/progress/${trackId}`, { method: 'DELETE' });
}

export async function completeProgress(
  campaignId: string,
  trackId: string,
  outcome?: string
): Promise<void> {
  await authFetch(`${gameBase(campaignId)}/progress/${trackId}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ outcome: outcome ?? null }),
  });
}

export async function setDenizenMatrix(
  campaignId: string,
  trackId: string,
  denizens: { slotIndex: number; name: string }[]
): Promise<void> {
  await authFetch(`${gameBase(campaignId)}/progress/${trackId}/denizens`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ denizens }),
  });
}

export async function rollDenizenMatrix(
  campaignId: string,
  trackId: string
): Promise<{ roll: number; slotIndex: number; name: string; rarity: string }> {
  const res = await authFetch(`${gameBase(campaignId)}/progress/${trackId}/denizens/roll`, { method: 'POST' });
  return res.json();
}

// Usage tracking
export interface UsageInfo {
  tier: string;
  opusBalance: number;
  opusExchangesUsed: number;
  sonnetExchangesUsed: number;
  totalInputTokens: number;
  totalOutputTokens: number;
}

export async function fetchUsage(campaignId: string): Promise<UsageInfo> {
  const res = await authFetch(`${gameBase(campaignId)}/usage`);
  if (!res.ok) throw new Error('Failed to fetch usage');
  return res.json();
}

export async function addOpusExchanges(campaignId: string, count: number): Promise<void> {
  await authFetch(`${gameBase(campaignId)}/usage/add-opus`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ count }),
  });
}

// Context memory (established lore + recent recap)
export interface ContextMemory {
  establishedLore: string;
  recentRecap: string;
}

export async function fetchContextMemory(campaignId: string): Promise<ContextMemory> {
  const res = await authFetch(`${gameBase(campaignId)}/context-memory`);
  if (!res.ok) throw new Error('Failed to fetch context memory');
  return res.json();
}

export async function patchContextMemory(
  campaignId: string,
  patch: { establishedLore?: string; recentRecap?: string }
): Promise<void> {
  await authFetch(`${gameBase(campaignId)}/context-memory`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
}

// OOC chat
export type OocCallbacks = {
  onText: (chunk: string) => void;
  onUsage?: (usage: TokenUsage) => void;
  onDone: () => void;
  onError: (err: string) => void;
};

export async function sendOoc(
  campaignId: string,
  content: string,
  callbacks: OocCallbacks,
  model?: string,
): Promise<void> {
  let res: Response;
  try {
    res = await authFetch(`${gameBase(campaignId)}/ooc`, {
      method: 'POST',
      headers: buildHeaders(model),
      body: JSON.stringify({ content }),
    });
  } catch {
    callbacks.onError('Network error');
    return;
  }
  if (!res.ok || !res.body) {
    if (res.status === 402) {
      try {
        const body = await res.json();
        callbacks.onError(body.error ?? 'Exchange limit reached.');
      } catch {
        callbacks.onError('Exchange limit reached.');
      }
    } else {
      callbacks.onError('Server error');
    }
    return;
  }
  await consumeStream(res, {
    onText: callbacks.onText,
    onState: () => {},
    onUsage: callbacks.onUsage,
    onDone: callbacks.onDone,
    onError: callbacks.onError,
  });
}

// Publish endpoints
export async function getPublishSettings(campaignId: string): Promise<PublishSettings> {
  const res = await authFetch(`/api/campaigns/${campaignId}/publish`);
  if (!res.ok) throw new Error('Failed to fetch publish settings');
  return res.json();
}

export async function updatePublishSettings(
  campaignId: string,
  settings: { visibility: string; slug?: string | null; summary?: string | null; excerpt?: string | null; mapLabelsJson?: string | null; mapStartingLabelId?: string | null }
): Promise<PublishSettings> {
  const res = await authFetch(`/api/campaigns/${campaignId}/publish`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  });
  if (!res.ok) throw new Error('Failed to update publish settings');
  return res.json();
}

export async function deleteChronicle(campaignId: string): Promise<void> {
  const res = await authFetch(`/api/campaigns/${campaignId}/publish`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete chronicle');
}

export async function deleteChronicleBySlug(slug: string): Promise<void> {
  const res = await authFetch(`/api/showcase/${encodeURIComponent(slug)}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete chronicle');
}

// OOC history
export async function fetchOocMessages(campaignId: string): Promise<{ role: 'user' | 'assistant'; content: string }[]> {
  const res = await authFetch(`${gameBase(campaignId)}/ooc`);
  if (!res.ok) return [];
  return res.json();
}

// Campaign endpoints
export async function fetchCampaigns(): Promise<CampaignSummary[]> {
  const res = await authFetch('/api/campaigns');
  if (!res.ok) throw new Error('Failed to fetch campaigns');
  return res.json();
}

export async function deleteCampaign(id: string): Promise<void> {
  const res = await authFetch(`/api/campaigns/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete campaign');
}

export async function createCampaign(req: CreateCampaignRequest): Promise<string> {
  const res = await authFetch('/api/campaigns', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  });
  if (!res.ok) throw new Error('Failed to create campaign');
  const data = await res.json();
  return data.id as string;
}

// Oracle endpoints
export interface OracleSummary {
  id: string;
  name: string;
  category: string;
  isDelve: boolean;
  entryCount: number;
}

export interface OracleRollResult {
  tableId: string;
  tableName: string;
  roll: number;
  result: string;
}

export interface AskOracleResult {
  roll: number;
  threshold: number;
  likelihood: string;
  answer: boolean;
}

export async function fetchOracles(includeDelve = false): Promise<OracleSummary[]> {
  const res = await authFetch(`/api/oracles?includeDelve=${includeDelve}`);
  if (!res.ok) throw new Error('Failed to fetch oracles');
  return res.json();
}

export async function rollOracle(tableId: string): Promise<OracleRollResult> {
  const res = await authFetch(`/api/oracles/${tableId}/roll`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to roll oracle');
  return res.json();
}

export async function rollPayThePrice(): Promise<string> {
  const r = await rollOracle('pay_the_price');
  if (/^Roll twice more/i.test(r.result)) {
    const r1 = await rollOracle('pay_the_price');
    const r2 = await rollOracle('pay_the_price');
    const resolve = (sub: OracleRollResult): string => {
      if (/^Roll again/i.test(sub.result)) {
        return `(${sub.roll}) Worse result pending`;
      }
      return `(${sub.roll}) ${sub.result}`;
    };
    const s1 = resolve(r1);
    const s2 = resolve(r2);
    const same = r1.result === r2.result;
    return `(${r.roll}) Roll twice: ${s1} AND ${s2}${same ? ' — same result, make it worse' : ''}`;
  }
  if (/^Roll again/i.test(r.result)) {
    const r2 = await rollOracle('pay_the_price');
    return `(${r.roll}) Make it worse: (${r2.roll}) ${r2.result}`;
  }
  return `(${r.roll}) ${r.result}`;
}

export async function askOracle(likelihood: string): Promise<AskOracleResult> {
  const res = await authFetch('/api/oracles/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ likelihood }),
  });
  if (!res.ok) throw new Error('Failed to ask oracle');
  return res.json();
}

// Account endpoints
export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const res = await authFetch('/api/auth/password', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? 'Failed to change password');
  }
}

export async function changeEmail(newEmail: string, password: string): Promise<void> {
  const res = await authFetch('/api/auth/email', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ newEmail, password }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? 'Failed to change email');
  }
}

export async function changeDisplayName(displayName: string): Promise<void> {
  const res = await authFetch('/api/auth/display-name', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ displayName }),
  });
  if (!res.ok) throw new Error('Failed to change display name');
}

// Admin endpoints
export interface AdminUser {
  id: string;
  email: string;
  displayName: string | null;
  tier: string;
  isAdmin: boolean;
  freeExchangesUsed: number;
  opusExchangesBalance: number;
}

export interface AdminStats {
  totalUsers: number;
  activeCampaigns: number;
  totalMessages: number;
  totalExchanges: number;
  totalInputTokens: number;
  totalOutputTokens: number;
}

export async function fetchAllUsers(): Promise<AdminUser[]> {
  const res = await authFetch('/api/admin/users');
  if (!res.ok) throw new Error('Failed to fetch users');
  return res.json();
}

export async function fetchAdminStats(): Promise<AdminStats> {
  const res = await authFetch('/api/admin/stats');
  if (!res.ok) throw new Error('Failed to fetch stats');
  return res.json();
}

export async function fetchRegistrationStatus(): Promise<boolean> {
  const res = await authFetch('/api/admin/registration');
  if (!res.ok) throw new Error('Failed to fetch registration status');
  const data = await res.json();
  return data.open;
}

export async function setRegistrationOpen(open: boolean): Promise<void> {
  const res = await authFetch('/api/admin/registration', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ open }),
  });
  if (!res.ok) throw new Error('Failed to set registration status');
}

export async function setUserTier(userId: string, tier: string): Promise<void> {
  const res = await authFetch(`/api/admin/users/${userId}/tier`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tier }),
  });
  if (!res.ok) throw new Error('Failed to set tier');
}

export async function adjustUserOpus(userId: string, delta: number): Promise<void> {
  const res = await authFetch(`/api/admin/users/${userId}/opus`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ delta }),
  });
  if (!res.ok) throw new Error('Failed to adjust opus balance');
}

export async function setUserAdmin(userId: string, isAdmin: boolean): Promise<void> {
  const res = await authFetch(`/api/admin/users/${userId}/admin`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isAdmin }),
  });
  if (!res.ok) throw new Error('Failed to set admin status');
}

export async function deleteUser(userId: string): Promise<void> {
  const res = await authFetch(`/api/admin/users/${userId}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to delete user');
}
