/**
 * Username Authentication Hook
 * Phase 1: Hook for username operations
 */

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import {
  getUserIdentity,
  setUsername as setUsernameService,
  validateUsername,
  type UserIdentity
} from '@/lib/auth/usernameAuth';

export function useUsernameAuth() {
  const { user, profile } = useAuth();
  const userId = user?.id;
  const [identity, setIdentity] = useState<UserIdentity | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasUsername, setHasUsername] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const loadIdentity = useCallback(async () => {
    if (!userId) return;

    setIsLoading(true);
    setError(null);
    try {
      const data = await getUserIdentity(userId);
      setIdentity(data);
      setHasUsername(!!data);
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error('Load identity error:', error);
      // INV-TRUTH-001: retain the last identity and expose the read failure;
      // an outage must not be represented as `hasUsername: false`.
      setError(error);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      setIsLoading(false);
      return;
    }

    loadIdentity();
  }, [userId, loadIdentity]);

  const setUsername = async (
    username: string,
  ): Promise<{ success: boolean; error?: string }> => {
    if (!user) {
      return { success: false, error: 'Not authenticated' };
    }
    if (!profile?.tenant_id) {
      return { success: false, error: 'No tenant found' };
    }

    try {
      const result = await setUsernameService(
        user.id,
        username,
        profile.tenant_id,
      );

      if (result.success) {
        await loadIdentity();
      }

      return result;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to set username';
      return {
        success: false,
        error: message
      };
    }
  };

  const checkUsernameAvailability = async (
    username: string
  ): Promise<{ available: boolean; error?: string }> => {
    if (!profile?.tenant_id) {
      return { available: false, error: 'No tenant found' };
    }

    try {
      const validation = await validateUsername(username, profile.tenant_id);
      return {
        available: validation.valid && validation.available,
        error: validation.error ?? undefined
      };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to check username';
      return {
        available: false,
        error: message
      };
    }
  };

  return {
    identity,
    hasUsername,
    isLoading,
    error,
    setUsername,
    checkUsernameAvailability,
    reloadIdentity: loadIdentity
  };
}
