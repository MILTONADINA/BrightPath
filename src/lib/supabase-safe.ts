/**
 * Safe Supabase client wrapper
 * Provides graceful degradation when environment variables are missing
 */

import React from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

let cachedClient: SupabaseClient<Database> | null = null;
let initError: Error | null = null;

export const isSupabaseConfigured = (): boolean => {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  return !!(url && key);
};

export const getSupabase = async (): Promise<SupabaseClient<Database>> => {
  // Return cached client if available
  if (cachedClient) return cachedClient;
  
  // Return cached error if initialization failed before
  if (initError) throw initError;
  
  // Check configuration
  if (!isSupabaseConfigured()) {
    const missing = [];
    if (!import.meta.env.VITE_SUPABASE_URL) missing.push('VITE_SUPABASE_URL');
    if (!import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) missing.push('VITE_SUPABASE_PUBLISHABLE_KEY');
    
    initError = new Error(
      `Supabase not configured. Missing: ${missing.join(', ')}. ` +
      `Set these environment variables in your hosting platform.`
    );
    throw initError;
  }
  
  try {
    // Import the actual client (this may throw if vars are invalid)
    const { supabase } = await import('@/integrations/supabase/client');
    cachedClient = supabase;
    return supabase;
  } catch (error) {
    initError = error as Error;
    console.error('[Supabase] Failed to initialize:', error);
    throw new Error(`Failed to initialize Supabase client: ${(error as Error).message}`);
  }
};

/**
 * Hook-friendly wrapper that returns null when Supabase isn't configured
 * Use this in components that need to handle missing configuration gracefully
 */
export const useSupabaseSafe = () => {
  const [client, setClient] = React.useState<SupabaseClient<Database> | null>(null);
  const [error, setError] = React.useState<Error | null>(null);
  const [loading, setLoading] = React.useState(true);
  
  React.useEffect(() => {
    getSupabase()
      .then(setClient)
      .catch(setError)
      .finally(() => setLoading(false));
  }, []);
  
  return { client, error, loading, isConfigured: isSupabaseConfigured() };
};

// For backwards compatibility - direct import
// This will throw at module load if envs are missing (expected for dev workflow)
export { supabase } from '@/integrations/supabase/client';
