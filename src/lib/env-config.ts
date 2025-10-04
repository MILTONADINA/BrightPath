/**
 * Environment configuration with validation
 * Centralizes all environment variables with type safety
 */

import { z } from 'zod';

const envSchema = z.object({
  // Supabase (provided by Lovable Cloud)
  VITE_SUPABASE_URL: z.string().url(),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  VITE_SUPABASE_PROJECT_ID: z.string().min(1),
  
  // Storage encryption key (required for production)
  VITE_STORAGE_ENCRYPTION_KEY: z.string().min(32).optional(),
  
  // Environment
  DEV: z.boolean(),
  PROD: z.boolean(),
  MODE: z.enum(['development', 'production', 'test']),
});

type EnvConfig = z.infer<typeof envSchema>;

function validateEnv(): EnvConfig {
  try {
    return envSchema.parse({
      VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
      VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      VITE_SUPABASE_PROJECT_ID: import.meta.env.VITE_SUPABASE_PROJECT_ID,
      VITE_STORAGE_ENCRYPTION_KEY: import.meta.env.VITE_STORAGE_ENCRYPTION_KEY,
      DEV: import.meta.env.DEV,
      PROD: import.meta.env.PROD,
      MODE: import.meta.env.MODE,
    });
  } catch (error) {
      import('@/lib/production-logger').then(({ prodConsole }) => {
        prodConsole.error('Environment validation failed:', error);
      });
      throw new Error('Invalid environment configuration. Please check your environment variables.');
  }
}

// Validate on module load
export const env = validateEnv();

// Helper functions
export const isDevelopment = env.DEV;
export const isProduction = env.PROD;
export const isTest = env.MODE === 'test';
