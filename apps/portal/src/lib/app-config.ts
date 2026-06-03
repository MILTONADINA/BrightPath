/**
 * Centralized application configuration
 * All hard-coded values should be moved here
 */

import { z } from 'zod';

// Helper to clamp numbers within a defined range
function clamp(value: number | undefined, min: number, max: number, defaultValue: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return defaultValue;
  }
  return Math.min(Math.max(value, min), max);
}

// Configuration schema with validation
const configSchema = z.object({
  env: z.enum(["development", "production", "test"]),
  cache: z.object({
    cleanupIntervalMs: z.number().min(60000).default(300000), // 5 minutes
    defaultTtlMs: z.number().min(0).default(300000), // 5 minutes
  }),

  websocket: z.object({
    maxReconnectAttempts: z.number().min(1).max(20).default(5),
    maxReconnectDelayMs: z.number().min(1000).max(120000).default(30000),
    reconnectBaseDelayMs: z.number().min(100).max(10000).default(1000),
  }),

  ui: z.object({
    debounceMs: z.number().min(0).max(5000).default(300),
    throttleMs: z.number().min(0).max(5000).default(100),
    phonePlaceholder: z.string().default('+254 7XX XXX XXX'),
  }),

  retry: z.object({
    maxRetries: z.number().min(1).max(10).default(3),
    baseDelayMs: z.number().min(100).max(10000).default(1000),
  }),

  db: z.object({
    queryLimit: z.number().min(1).max(10000).default(1000),
    batchSize: z.number().min(1).max(1000).default(100),
  }),

  auth: z.object({
    resendCooldownMs: z.number().min(1000).max(300000).default(60000), // 1 minute
    otpCooldownMs: z.number().min(1000).max(300000).default(60000), // 1 minute
    sessionTimeoutMs: z.number().min(300000).max(86400000).default(3600000), // 1 hour
  }),

  validation: z.object({
    phoneRegex: z.string().default('^\\+254[17]\\d{8}$'), // Kenya format
    maxNameLength: z.number().min(1).max(1000).default(100),
    maxEmailLength: z.number().min(1).max(1000).default(255),
    maxMessageLength: z.number().min(1).max(100000).default(10000),
  }),

  currency: z.object({
    default: z.string().length(3).default('KES'),
    supported: z.array(z.string().length(3)).default(['KES', 'USD', 'GBP', 'EUR']),
  }),

  upload: z.object({
    maxFileSizeMb: z.number().min(1).max(1000).default(10),
    allowedImageTypes: z.array(z.string()).default(['image/jpeg', 'image/png', 'image/gif', 'image/webp']),
    allowedDocTypes: z.array(z.string()).default([
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ]),
  }),
});

export type AppConfig = z.infer<typeof configSchema>;

// Default configuration
const defaultConfig: AppConfig = {
  env: "development",
  cache: {
    cleanupIntervalMs: 300000,
    defaultTtlMs: 300000,
  },
  websocket: {
    maxReconnectAttempts: 5,
    maxReconnectDelayMs: 30000,
    reconnectBaseDelayMs: 1000,
  },
  ui: {
    debounceMs: 300,
    throttleMs: 100,
    phonePlaceholder: '+254 7XX XXX XXX',
  },
  retry: {
    maxRetries: 3,
    baseDelayMs: 1000,
  },
  db: {
    queryLimit: 1000,
    batchSize: 100,
  },
  auth: {
    resendCooldownMs: 60000,
    otpCooldownMs: 60000,
    sessionTimeoutMs: 3600000,
  },
  validation: {
    phoneRegex: '^\\+254[17]\\d{8}$',
    maxNameLength: 100,
    maxEmailLength: 255,
    maxMessageLength: 10000,
  },
  currency: {
    default: 'KES',
    supported: ['KES', 'USD', 'GBP', 'EUR'],
  },
  upload: {
    maxFileSizeMb: 10,
    allowedImageTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
    allowedDocTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
  },
};

// Current active configuration
let activeConfig: AppConfig = defaultConfig;

/**
 * Initialize configuration (can be extended to load from env or database)
 */
export function initializeAppConfig(rawConfig: Partial<AppConfig> = {}): AppConfig {
  const sanitizedConfig: AppConfig = {
    env: rawConfig.env || defaultConfig.env,
    cache: {
      ...defaultConfig.cache,
      ...(rawConfig.cache || {}),
      cleanupIntervalMs: clamp(rawConfig.cache?.cleanupIntervalMs, 60000, 86400000, defaultConfig.cache.cleanupIntervalMs),
    },
    db: {
      ...defaultConfig.db,
      ...(rawConfig.db || {}),
      queryLimit: clamp(rawConfig.db?.queryLimit, 1, 10000, defaultConfig.db.queryLimit),
    },
    websocket: {
      ...defaultConfig.websocket,
      ...(rawConfig.websocket || {}),
      maxReconnectAttempts: clamp(rawConfig.websocket?.maxReconnectAttempts, 0, 50, defaultConfig.websocket.maxReconnectAttempts),
    },
    ui: {
      ...defaultConfig.ui,
      ...(rawConfig.ui || {}),
    },
    retry: {
      ...defaultConfig.retry,
      ...(rawConfig.retry || {}),
    },
    auth: {
      ...defaultConfig.auth,
      ...(rawConfig.auth || {}),
    },
    validation: {
      ...defaultConfig.validation,
      ...(rawConfig.validation || {}),
    },
    currency: {
      ...defaultConfig.currency,
      ...(rawConfig.currency || {}),
      default: (rawConfig.currency?.default || defaultConfig.currency.default).slice(0, 3),
    },
    upload: {
      ...defaultConfig.upload,
      ...(rawConfig.upload || {}),
    },
  };

  try {
    const config = configSchema.parse(sanitizedConfig);
    activeConfig = Object.freeze(config);
    return activeConfig;
  } catch (error) {
    // Use production logger for config errors
    import("@/lib/production-logger").then(({ prodConsole }) => {
      prodConsole.error('[Config] Configuration validation failed:', error);
    }).catch(() => {
      // Silent fallback - should never happen
    });
    return defaultConfig;
  }
}

/**
 * Get current configuration
 */
export function getAppConfig(): AppConfig {
  return activeConfig;
}

/**
 * Update configuration at runtime (use sparingly)
 */
export function updateAppConfig(updates: Partial<AppConfig>): AppConfig {
  try {
    const mergedConfig = {
      ...activeConfig,
      ...updates,
    };
    activeConfig = configSchema.parse(mergedConfig);
    return activeConfig;
  } catch (error) {
    // Use production logger for config errors
    import("@/lib/production-logger").then(({ prodConsole }) => {
      prodConsole.error('[Config] Configuration update validation failed:', error);
    }).catch(() => {
      // Silent fallback - should never happen
    });
    // Return current config unchanged on validation failure
    return activeConfig;
  }
}

// Initialize with defaults
initializeAppConfig();
