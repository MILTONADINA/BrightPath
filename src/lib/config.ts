/**
 * Centralized configuration system with validation
 * All configuration values should be defined here with proper defaults
 */

import { z } from 'zod';
import { prodConsole } from './production-logger';

// Environment-based configuration schema
const configSchema = z.object({
  // API Configuration
  api: z.object({
    baseUrl: z.string().url().default(import.meta.env.VITE_API_BASE_URL || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173')),
    timeout: z.number().positive().default(30000),
    retryAttempts: z.number().int().min(0).max(5).default(3),
    retryDelay: z.number().positive().default(1000),
    query: z.object({
      staleTime: z.number().positive().default(300000), // 5 min
      gcTime: z.number().positive().default(600000), // 10 min
      retry: z.number().int().min(0).max(5).default(1),
      refetchOnWindowFocus: z.boolean().default(false),
      refetchOnMount: z.boolean().default(false),
    }).default({}),
  }).default({}),

  // Authentication Configuration
  auth: z.object({
    sessionTimeout: z.number().positive().default(3600000), // 1 hour in ms
    refreshThreshold: z.number().positive().default(300000), // 5 minutes in ms
    maxLoginAttempts: z.number().int().positive().default(5),
    lockoutDuration: z.number().positive().default(900000), // 15 minutes in ms
  }).default({}),

  // Pagination Configuration
  pagination: z.object({
    defaultPageSize: z.number().int().positive().default(20),
    maxPageSize: z.number().int().positive().default(100),
    pageSizeOptions: z.array(z.number().int().positive()).default([10, 20, 50, 100]),
  }).default({}),

  // Rate Limiting Configuration
  rateLimit: z.object({
    maxRequests: z.number().int().positive().default(100),
    windowMs: z.number().positive().default(60000), // 1 minute
    paymentMaxRequests: z.number().int().positive().default(5),
    paymentWindowMs: z.number().positive().default(300000), // 5 minutes
  }).default({}),

  // File Upload Configuration
  upload: z.object({
    maxFileSize: z.number().positive().default(10 * 1024 * 1024), // 10MB
    allowedTypes: z.array(z.string()).default([
      'image/jpeg',
      'image/png',
      'image/gif',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ]),
  }).default({}),

  // Feature Flags
  features: z.object({
    enableOfflineMode: z.boolean().default(false),
    enableRealtime: z.boolean().default(true),
    enableAnalytics: z.boolean().default(true),
    enableNotifications: z.boolean().default(true),
  }).default({}),

  // Communication Configuration
  communication: z.object({
    sms: z.object({
      enabled: z.boolean().default(false),
      provider: z.enum(['africas_talking', 'twilio']).default('africas_talking'),
      sandboxMode: z.boolean().default(true),
    }).default({}),
    whatsapp: z.object({
      enabled: z.boolean().default(false),
      sandboxMode: z.boolean().default(true),
    }).default({}),
    email: z.object({
      enabled: z.boolean().default(true),
      fromAddress: z.string().email().default('noreply@schoolsync.app'),
      fromName: z.string().default('SchoolSync'),
    }).default({}),
  }).default({}),

  // Payment Configuration
  payment: z.object({
    tax: z.object({
      enabled: z.boolean().default(true),
      defaultRate: z.number().min(0).max(100).default(16),
      type: z.enum(['vat', 'gst', 'sales_tax']).default('vat'),
    }).default({}),
    mpesa: z.object({
      enabled: z.boolean().default(false),
      sandboxMode: z.boolean().default(true),
      callbackTimeout: z.number().positive().default(60000), // 1 minute
      pollInterval: z.number().positive().default(3000), // 3 seconds
    }).default({}),
    stripe: z.object({
      enabled: z.boolean().default(false),
      sandboxMode: z.boolean().default(true),
    }).default({}),
    card: z.object({
      enabled: z.boolean().default(false),
      comingSoon: z.boolean().default(true),
    }).default({}),
    airtelMoney: z.object({
      enabled: z.boolean().default(true), // Enabled by default since fully implemented
      comingSoon: z.boolean().default(false),
    }).default({}),
    mtnMobileMoney: z.object({
      enabled: z.boolean().default(true), // Enabled by default since fully implemented
      comingSoon: z.boolean().default(false),
    }).default({}),
    bankTransfer: z.object({
      enabled: z.boolean().default(true),
      manualVerification: z.boolean().default(true),
    }).default({}),
  }).default({}),

  // Timetable Configuration
  timetable: z.object({
    defaultSlots: z.array(z.string().regex(/^\d{2}:\d{2}$/)).default([
      "08:00", "09:00", "10:00", "11:00", "12:00",
      "13:00", "14:00", "15:00", "16:00", "17:00",
    ]),
    slotDuration: z.number().int().positive().default(60), // minutes
  }).default({}),

  // Security Configuration
  security: z.object({
    enableCSRF: z.boolean().default(true),
    enableRateLimiting: z.boolean().default(true),
    enableInputSanitization: z.boolean().default(true),
    passwordMinLength: z.number().int().positive().default(10),
    passwordRequireUppercase: z.boolean().default(true),
    passwordRequireLowercase: z.boolean().default(true),
    passwordRequireNumbers: z.boolean().default(true),
    passwordRequireSpecialChars: z.boolean().default(true),
  }).default({}),

  // Locale & Phone Configuration
  locale: z.object({
    defaultCountryCode: z.string().default('+254'),
    phoneRegex: z.string().default('^(\\+254|0)[17]\\d{8}$'),
    phonePlaceholder: z.string().default('+254 7XX XXX XXX'),
    defaultCurrency: z.string().length(3).default('KES'),
    supportedCurrencies: z.array(z.string()).default(['KES', 'USD', 'GBP', 'EUR']),
  }).default({}),

  // Integration Configuration
  integrations: z.object({
    mpesa: z.object({
      callbackPath: z.string().default('/api/mpesa-callback'),
    }).default({}),
    sms: z.object({
      callbackPath: z.string().default('/api/sms-callback'),
    }).default({}),
    whatsapp: z.object({
      callbackPath: z.string().default('/api/whatsapp-callback'),
    }).default({}),
  }).default({}),

  // Database Configuration
  database: z.object({
    queryLimit: z.number().int().positive().default(1000),
    batchSize: z.number().int().positive().default(100),
  }).default({}),

  // UI Configuration
  ui: z.object({
    toastDuration: z.number().positive().default(5000),
    debounceDelay: z.number().positive().default(300),
    animationDuration: z.number().positive().default(200),
  }).default({}),

  // Monitoring Configuration
  monitoring: z.object({
    enableErrorTracking: z.boolean().default(true),
    enablePerformanceTracking: z.boolean().default(true),
    sampleRate: z.number().min(0).max(1).default(0.1), // 10% sampling
  }).default({}),

  // Polling Configuration
  polling: z.object({
    dashboardRefetchMs: z.number().positive().min(10000).default(60000), // 1 minute
    notificationsRefetchMs: z.number().positive().min(5000).default(30000), // 30 seconds
  }).default({}),
});

// Type inference from schema
export type AppConfig = z.infer<typeof configSchema>;

// Default configuration
const defaultConfig: AppConfig = configSchema.parse({});

// Runtime configuration (can be overridden)
let runtimeConfig: AppConfig = { ...defaultConfig };

/**
 * Initialize configuration with custom values
 * Should be called early in the application lifecycle
 */
export function initializeConfig(customConfig?: Partial<AppConfig>): AppConfig {
  try {
    const merged = {
      ...defaultConfig,
      ...customConfig,
      api: { ...defaultConfig.api, ...customConfig?.api },
      auth: { ...defaultConfig.auth, ...customConfig?.auth },
      pagination: { ...defaultConfig.pagination, ...customConfig?.pagination },
      rateLimit: { ...defaultConfig.rateLimit, ...customConfig?.rateLimit },
      upload: { ...defaultConfig.upload, ...customConfig?.upload },
      features: { ...defaultConfig.features, ...customConfig?.features },
      locale: { ...defaultConfig.locale, ...customConfig?.locale },
      database: { ...defaultConfig.database, ...customConfig?.database },
      communication: {
        ...defaultConfig.communication,
        ...customConfig?.communication,
        sms: { ...defaultConfig.communication.sms, ...customConfig?.communication?.sms },
        whatsapp: { ...defaultConfig.communication.whatsapp, ...customConfig?.communication?.whatsapp },
        email: { ...defaultConfig.communication.email, ...customConfig?.communication?.email },
      },
      payment: {
        ...defaultConfig.payment,
        ...customConfig?.payment,
        stripe: { ...defaultConfig.payment.stripe, ...customConfig?.payment?.stripe },
        card: { ...defaultConfig.payment.card, ...customConfig?.payment?.card },
        airtelMoney: { ...defaultConfig.payment.airtelMoney, ...customConfig?.payment?.airtelMoney },
        bankTransfer: { ...defaultConfig.payment.bankTransfer, ...customConfig?.payment?.bankTransfer },
        mpesa: { ...defaultConfig.payment.mpesa, ...customConfig?.payment?.mpesa },
      },
      security: { ...defaultConfig.security, ...customConfig?.security },
      ui: { ...defaultConfig.ui, ...customConfig?.ui },
      monitoring: { ...defaultConfig.monitoring, ...customConfig?.monitoring },
      polling: { ...defaultConfig.polling, ...customConfig?.polling },
    };

    runtimeConfig = configSchema.parse(merged);
    return runtimeConfig;
  } catch (error) {
    prodConsole.error('Configuration validation failed:', error);
    throw new Error('Invalid configuration');
  }
}

/**
 * Get current configuration
 */
export function getConfig(): AppConfig {
  return runtimeConfig;
}

/**
 * Get specific configuration section
 */
export function getConfigSection<K extends keyof AppConfig>(section: K): AppConfig[K] {
  return runtimeConfig[section];
}

/**
 * Update configuration at runtime (use sparingly)
 */
export function updateConfig(updates: Partial<AppConfig>): void {
  runtimeConfig = initializeConfig(updates);
}

// DO NOT auto-initialize to prevent circular dependencies
// Configuration will be initialized on first use
