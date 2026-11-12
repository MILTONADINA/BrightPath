/**
 * Re-authentication Hook
 * Phase 1: Hook for managing re-auth requirements
 */

import { prodConsole } from "@/lib/production-logger";
import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { checkReauthRequired, performReauth, logSensitiveAction, type ReauthElevation } from '@/lib/auth/reauth';

interface UseReauthOptions {
  entityType: string;
  entityId?: string | null;
  actionType?: 'view' | 'modify';
}

export function useReauth(options: UseReauthOptions) {
  const { user } = useAuth();
  const [isReauthRequired, setIsReauthRequired] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const [isReauthing, setIsReauthing] = useState(false);

  const checkReauth = React.useCallback(async () => {
    if (!user) return;

    setIsChecking(true);
    try {
      const required = await checkReauthRequired(
        user.id,
        options.actionType || 'view',
        options.entityType
      );
      setIsReauthRequired(required);
    } catch (error) {
      prodConsole.error('Reauth check error:', error);
      setIsReauthRequired(true); // Fail safe
    } finally {
      setIsChecking(false);
    }
  }, [user, options.actionType, options.entityType]);

  useEffect(() => {
    if (!user) {
      setIsChecking(false);
      return;
    }

    void checkReauth();
  }, [user, options.entityType, checkReauth]);

  const reauth = async (
    password: string,
    elevation?: ReauthElevation,
  ): Promise<{ success: boolean; error?: string }> => {
    if (!user) {
      return { success: false, error: 'Not authenticated' };
    }

    setIsReauthing(true);
    try {
      const result = await performReauth(password, elevation);

      if (result.success) {
        setIsReauthRequired(false);

        // Log successful reauth
        await logSensitiveAction(
          options.actionType || 'view',
          options.entityType,
          options.entityId || null
        );
      }

      return {
        success: result.success || false,
        error: result.error
      };
    } catch (error: unknown) {
      return {
        success: false,
        error: (error instanceof Error ? error.message : String(error)) || 'Re-authentication failed'
      };
    } finally {
      setIsReauthing(false);
    }
  };

  return {
    isReauthRequired,
    isChecking,
    isReauthing,
    reauth,
    checkReauth
  };
}
