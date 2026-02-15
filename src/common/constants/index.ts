// Round durations in milliseconds
export const ROUND_DURATIONS = {
  submission: 10 * 60 * 1000, // 10 minutes
  betting: 5 * 60 * 1000, // 5 minutes
  judging: 5 * 60 * 1000, // 5 minutes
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
