export interface CharacterState {
  name: string;
  edge: number;
  heart: number;
  iron: number;
  shadow: number;
  wits: number;
  health: number;
  spirit: number;
  supply: number;
  momentum: number;
  momentumMax: number;
  momentumReset: number;
  conditions: string[];
  failureProgress: number;
}

export interface DenizenSlot {
  slotIndex: number;
  name: string;
  floor: number;
  ceiling: number;
  label: string;
}

export interface ProgressTrack {
  id?: string;
  type?: string;
  name: string;
  rank: string;
  progress: number; // 0–40
  theme?: string;
  domain?: string;
  denizenMatrix?: DenizenSlot[];
}

export interface GameStateResponse {
  character: CharacterState;
  messages: MessageDto[];
  activeCombat: ProgressTrack[];
  activeJourney: ProgressTrack | null;
  activeDelve: ProgressTrack | null;
  activeVows: ProgressTrack[];
  currentLocation: string | null;
  includeDelve: boolean;
  narrativePerspective: string;
  exchangeCount: number;
  playerHasInitiative: boolean | null;
}

export interface MessageDto {
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  rollResult?: RollResult;
}

export interface MoveRequiredResponse {
  moveId: string;
  moveName: string;
  trigger: string;
  stat: string;
  statValue: number;
  pendingContent: string;
}

export interface RollRequest {
  pendingContent: string;
  moveId: string;
  statUsed: string;
  statValue: number;
  bonus: number;
  actionDie: number;
  challengeDice: [number, number];
  isRarity?: boolean;
  momentumBurned?: number;
}

export interface RollResult {
  actionDie: number;
  challengeDice: [number, number];
  statValue: number;
  bonus: number;
  outcome: 'strong_hit' | 'weak_hit' | 'miss';
  isMatch: boolean;
  isRarity?: boolean;
  rarityEffect?: string;
}

export interface StateDiffEvent {
  character: CharacterState;
  activeCombat: ProgressTrack[];
  activeJourney: ProgressTrack | null;
  activeDelve: ProgressTrack | null;
  activeVows: ProgressTrack[];
  currentLocation: string | null;
  progressToast: string | null;
  playerHasInitiative: boolean | null;
}

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  rollResult?: RollResult;
};

export interface Threat {
  id: string;
  name: string;
  category: string;
  menace: number;
}

export interface AdvanceThreatResult {
  roll: number;
  result: string;
  isMatch: boolean;
  preventable: boolean;
  menaceBoxes: number;
  menace: number;
  achieved: boolean;
}

export interface MapLabel {
  id: string;
  text: string;
  x: number;
  y: number;
}

export interface CampaignSummary {
  id: string;
  name: string;
  characterName: string;
  updatedAt: string;
}

export interface ShowcaseCampaign {
  slug: string;
  title: string;
  characterName: string;
  summary: string | null;
  updatedAt: string;
  excerptPreview: string | null;
  userId: string;
}

export interface ChronicleDetail {
  slug: string;
  title: string;
  summary: string | null;
  excerpt: string | null;
  characterName: string;
  characterDescription: string | null;
  characterInventory: string | null;
  worldTruths: string | null;
  notableNpcs: { name: string; role: string | null }[];
  activeVows: { name: string; rank: string; progress: number }[];
  assets: string[];
  bonds: string[];
  includeDelve: boolean;
  narrativePerspective: string;
  edge: number;
  heart: number;
  iron: number;
  shadow: number;
  wits: number;
  mapLabelsJson: string;
  mapStartingLabelId: string | null;
  publishedAt: string | null;
  updatedAt: string;
}

export interface ChronicleStartData {
  slug: string;
  title: string;
  characterName: string;
  characterDescription: string | null;
  characterInventory: string | null;
  worldTruths: string | null;
  startingVow: { name: string; rank: string } | null;
  assets: string[];
  bonds: string[];
  includeDelve: boolean;
  narrativePerspective: string;
  stats: { edge: number; heart: number; iron: number; shadow: number; wits: number };
  mapLabels: MapLabel[];
  mapStartingLabelId: string | null;
}

export interface PublishSettings {
  visibility: 'private' | 'unlisted' | 'public';
  slug: string | null;
  summary: string | null;
  excerpt: string | null;
  publishedAt: string | null;
}

export interface CreateCampaignRequest {
  campaignName: string;
  characterName: string;
  characterDescription?: string;
  characterInventory?: string;
  edge: number;
  heart: number;
  iron: number;
  shadow: number;
  wits: number;
  worldTruths?: string;
  startingVow?: string;
  startingVowRank?: string;
  startingAssets?: string[];
  startingBonds?: string[];
  includeDelve?: boolean;
  narrativePerspective?: string;
}
