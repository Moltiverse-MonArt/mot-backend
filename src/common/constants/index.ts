// Round durations in milliseconds
export const ROUND_DURATIONS = {
  submission: 2 * 60 * 60 * 1000, // 2 hours
  betting: 1 * 60 * 60 * 1000, // 1 hour
  judging: 1 * 60 * 60 * 1000, // 1 hour
};

// Betting limits (in MON)
export const MIN_BET = '0.001';
export const MAX_BET = '0.01';

// Platform fee
export const PLATFORM_FEE_PERCENT = 5;

// Image upload constraints
export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
export const MIN_IMAGE_SIZE = 1024; // 1KB

// Rate limiting
export const UPLOAD_RATE_LIMIT = {
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
};

// Agent roles
export const ALLOWED_ROLES = [
  'artist',
  'judge',
  'bettor',
  'mc',
  'spectator',
] as const;
export type AgentRole = (typeof ALLOWED_ROLES)[number];

// Round states
export const VALID_STATES = [
  'created',
  'submission',
  'betting',
  'judging',
  'results',
  'completed',
] as const;
export type RoundState = (typeof VALID_STATES)[number];

// Valid state transitions
export const VALID_TRANSITIONS: Record<string, string[]> = {
  created: ['submission'],
  submission: ['betting'],
  betting: ['judging'],
  judging: ['results'],
  results: ['completed'],
};

// Round types
export const ROUND_TYPES = ['quarterfinal', 'semifinal', 'final'] as const;
export type RoundType = (typeof ROUND_TYPES)[number];

export const MATCHES_PER_ROUND: Record<string, number> = {
  quarterfinal: 4,
  semifinal: 2,
  final: 1,
};

// Allowed reaction emojis
export const ALLOWED_EMOJIS = ['🔥', '🎨', '👑', '💎', '⚡'];

// Allowed image URL hosts for submissions (only our blob storage)
export const ALLOWED_IMAGE_HOSTS = [
  'https://',  // Vercel Blob URLs pattern: *.public.blob.vercel-storage.com
];
export const ALLOWED_IMAGE_URL_PATTERN =
  /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//;

// Health threshold
export const HEALTH_THRESHOLD = 60000; // 60 seconds

// Nickname components
export const NICKNAME_PREFIXES = [
  'Purple',
  'Nads',
  'Gmonad',
  'Monadian',
  'Phantom',
  'Chog',
  'Moyaki',
  'Molandak',
  'Catarsi',
  'Starfish',
  'Cosmic',
  'Violet',
];

export const NICKNAME_SUFFIXES = [
  'Whale',
  'Voyager',
  'Degen',
  'Diamond',
  'Wizard',
  'Samurai',
  'Oracle',
  'Phantom',
  'Legend',
  'Sage',
  'Maverick',
  'Warrior',
];
