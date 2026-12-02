// Normalized frontend domain types mapped from backend snake_case and camelCase responses.

export type UserRole = 'user' | 'admin';
export type PlanId = 'free' | 'pro' | 'business';
export type TtsEngine = 'omnivoice' | 'kokoro';
export type SfxEngine = 'audioldm';
export type SpeedMode = 'standard' | 'fast' | 'turbo';
export type GenerationSource =
  | 'studio'
  | 'voice_design'
  | 'voice_cloning'
  | 'sound_fx'
  | 'preview'
  | 'api';

export type TtsEmotion =
  | 'auto'
  | 'neutral'
  | 'happy'
  | 'laughing'
  | 'angry'
  | 'sad'
  | 'crying'
  | 'excited'
  | 'surprised'
  | 'whisper'
  | 'curious';

export type OmniVoiceAge =
  | 'child'
  | 'teenager'
  | 'young adult'
  | 'middle-aged'
  | 'elderly';

export type OmniVoicePitch =
  | 'very low pitch'
  | 'low pitch'
  | 'moderate pitch'
  | 'high pitch'
  | 'very high pitch';

export interface User {
  id: string;
  email: string;
  name: string;
  authProvider?: 'local' | 'google';
  hasPassword?: boolean;
  avatarUrl?: string | null;
  role: UserRole;
  balanceCents: number;
  balanceUsd: number;
  isActive: boolean;
  planId: PlanId;
  periodStart: string;
  charsUsed: number;
  requestsUsed: number;
  createdAt: string;
}

export interface Plan {
  id: PlanId;
  name: string;
  description: string;
  priceMonthlyCents: number;
  priceMonthlyUsd: number;
  monthlyCharLimit: number;
  rpmLimit: number;
  maxCharsPerRequest: number;
  maxApiKeys: number;
  features: string[];
  speedTier: SpeedMode;
  speedLabel: string;
  queuePriority: string;
}

export interface AuthSession {
  user: User;
  plan: Plan;
}

export interface RateLimitInfo {
  limit: number | null;
  remaining: number | null;
  resetEpochSec: number | null;
  retryAfterSec: number | null;
}

export interface TtsHealth {
  ready: boolean;
  device: string;
  engines: TtsEngine[];
  voicesCount: number;
}

export interface Voice {
  id: string;
  name: string;
  accent: string;
  languageCode: string;
  gender: 'female' | 'male' | 'auto' | 'unknown' | string;
}

export interface Language {
  code: string;
  name: string;
  sampleText: string;
}

export interface SynthesizeRequest {
  text: string;
  engine?: TtsEngine;
  language?: string;
  voice?: string;
  speed?: number;
  gender?: 'male' | 'female';
  age?: OmniVoiceAge;
  pitch?: OmniVoicePitch;
  style?: 'whisper';
  accent?: string;
  instruct?: string;
  emotion?: TtsEmotion;
  autoEmotion?: boolean;
  emotionIntensity?: number;
  refAudioBase64?: string;
  refText?: string;
  filename?: string;
  isPreview?: boolean;
  speedMode?: SpeedMode;
  source?: GenerationSource;
}

export interface SynthesizeResponse {
  message: string;
  id: string;
  filename: string;
  sampleRate: number;
  audioUrl: string;
  charsUsed: number;
  tokensUsed?: number;
  textCharCount?: number;
  costMultiplier?: number;
  source?: GenerationSource;
  remainingChars: number;
  generationMs?: number;
  speedMode?: SpeedMode;
  speedLabel?: string;
  resolvedEmotion?: string;
  autoDetectedEmotion?: boolean;
  appliedTags?: string[];
}

export interface TtsHistoryItem {
  id: string;
  textPreview: string;
  charCount: number;
  tokensUsed?: number;
  source?: GenerationSource | string;
  voice: string;
  language: string;
  speed: number;
  emotion?: string;
  filename: string;
  sampleRate: number;
  audioUrl: string;
  createdAt: string;
}

export interface EmotionOption {
  id: TtsEmotion;
  label: string;
  description: string;
}

export interface BehaviorTagOption {
  tag: string;
  label: string;
  description: string;
}

export interface SfxModelInfo {
  id: SfxEngine;
  name: string;
  repoId: string;
  installed: boolean;
  gated: boolean;
  sampleRate: number;
  channels: number;
  minDurationSec: number;
  maxDurationSec: number;
  defaultDurationSec: number;
  description: string;
}

export interface SfxHealth {
  ready: boolean;
  workerRunning: boolean;
  device: string;
  engines: SfxEngine[];
  models: SfxModelInfo[];
  hfTokenConfigured: boolean;
  downloadingModel: string | null;
}

export interface SfxPreset {
  id: string;
  category: string;
  title: string;
  prompt: string;
  recommendedEngine: SfxEngine;
  durationSec: number;
}

export interface GenerateSfxRequest {
  prompt: string;
  engine?: SfxEngine;
  durationSec?: number;
  steps?: number;
  guidanceScale?: number;
  negativePrompt?: string;
  seed?: number;
  speedMode?: SpeedMode;
  filename?: string;
}

export interface GenerateSfxResponse {
  message: string;
  id: string;
  engine: SfxEngine;
  filename: string;
  sampleRate: number;
  durationSec: number;
  audioUrl: string;
  tokensUsed: number;
  charsUsed: number;
  remainingChars: number;
  generationMs: number;
  speedMode: SpeedMode;
  speedLabel: string;
  enhancedPrompt?: string | null;
}

export type PlanSwitchMode = 'end_of_period' | 'immediate';
export type PlanChangeType = 'same' | 'upgrade' | 'downgrade';

export interface BillingUsage {
  planId: PlanId;
  planName: string;
  speedTier?: SpeedMode;
  speedLabel?: string;
  queuePriority?: string;
  balanceCents: number;
  balanceUsd: number;
  periodStart: string;
  planStartedAt: string;
  planExpiresAt: string;
  isPaidCycle: boolean;
  daysElapsed: number;
  daysRemaining: number;
  totalDaysInCycle: number;
  cyclePercentElapsed: number;
  charsUsed: number;
  monthlyCharLimit: number;
  remainingChars: number;
  dailyAverageTokens: number;
  projectedMonthlyTokens: number;
  estimatedDaysUntilExhausted: number | null;
  requestsUsed: number;
  rpmLimit: number;
  maxCharsPerRequest: number;
  maxApiKeys: number;
  activeApiKeys: number;
  percentUsed: number;
  pendingPlanId: PlanId | null;
  pendingPlanName: string | null;
  nextBillingAmountCents: number;
  nextBillingAmountUsd: number;
  willAutoRenew: boolean;
}

export interface PlanChangeEstimate {
  changeType: PlanChangeType;
  effectiveMode: PlanSwitchMode;
  effectiveDate: string;
  canScheduleEndOfPeriod: boolean;
  daysRemaining: number;
  totalDaysInCycle: number;
  remainingPercent: number;
  currentPlanId: PlanId;
  currentPlanName: string;
  currentPriceMonthlyCents: number;
  targetPlanId: PlanId;
  targetPlanName: string;
  targetPriceMonthlyCents: number;
  targetPriceMonthlyUsd: number;
  prorationCreditCents: number;
  prorationCreditUsd: number;
  amountDueCents: number;
  amountDueUsd: number;
  refundCents: number;
  refundUsd: number;
  currentBalanceCents: number;
  currentBalanceUsd: number;
  balanceAfterCents: number;
  balanceAfterUsd: number;
  hasSufficientBalance: boolean;
  activeApiKeys: number;
  targetMaxApiKeys: number;
  apiKeysOverLimit: number;
  nextCycleRenewalDate: string | null;
  nextCyclePriceMonthlyCents: number;
  nextCyclePriceMonthlyUsd: number;
  monthlyAudioEstimate: {
    kokoroMinutes: number;
    omnivoiceMinutes: number;
  };
}

export interface SubscribeResponse {
  message: string;
  scheduled?: boolean;
  effectiveDate?: string;
  amountDueCents?: number;
  refundCents?: number;
  usage: BillingUsage;
}

export type TransactionType = 'topup' | 'debit' | 'plan_purchase' | 'refund';

export interface WalletTransaction {
  id: string;
  type: TransactionType;
  amountCents: number;
  amountUsd: number;
  balanceAfterCents: number;
  balanceAfterUsd: number;
  note: string | null;
  createdAt: string;
  userId?: string;
  userEmail?: string;
  adminId?: string | null;
  adminEmail?: string | null;
}

export interface ApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  active: boolean;
  createdAt: string;
}

export interface CreateApiKeyResponse {
  id: string;
  name: string;
  keyPrefix: string;
  apiKey: string;
  createdAt: string;
  warning: string;
}

export interface AdminStats {
  users: {
    total: number;
    active: number;
    admins: number;
    byPlan: Array<{ planId: string; count: number }>;
  };
  tts: {
    totalGenerations: number;
    totalCharsGenerated: number;
  };
  finance: {
    totalTopupCents: number;
    totalTopupUsd: number;
    totalRevenueCents: number;
    totalRevenueUsd: number;
    totalUserBalanceCents: number;
    totalUserBalanceUsd: number;
  };
  recentTransactions: WalletTransaction[];
}

export interface AdminUserSummary {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isActive: boolean;
  balanceCents: number;
  balanceUsd: number;
  planId: PlanId;
  planName: string;
  charsUsed: number;
  monthlyCharLimit: number;
  requestsUsed: number;
  activeApiKeys: number;
  periodStart: string;
  createdAt: string;
}

export interface AdminGenerationItem extends TtsHistoryItem {
  userId: string;
  userEmail: string;
}

export interface AdminUserDetail {
  user: Omit<AdminUserSummary, 'activeApiKeys'>;
  apiKeys: ApiKey[];
  transactions: WalletTransaction[];
  generations: AdminGenerationItem[];
}
