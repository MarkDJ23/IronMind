import type { ShowcaseCampaign, ChronicleDetail } from '../types/game';

const BASE = '/api/showcase';

export async function fetchShowcase(page = 1, pageSize = 12): Promise<ShowcaseCampaign[]> {
  const res = await fetch(`${BASE}?page=${page}&pageSize=${pageSize}`);
  if (!res.ok) throw new Error('Failed to fetch showcase');
  return res.json();
}

export async function fetchFeatured(): Promise<ShowcaseCampaign[]> {
  const res = await fetch(`${BASE}/featured`);
  if (!res.ok) throw new Error('Failed to fetch featured');
  return res.json();
}

export async function fetchChronicle(slug: string): Promise<ChronicleDetail | null> {
  const res = await fetch(`${BASE}/${encodeURIComponent(slug)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('Failed to fetch chronicle');
  return res.json();
}
