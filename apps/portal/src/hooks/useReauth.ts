/**
 * Re-authentication Hook
 * Phase 1: Hook for managing re-auth requirements
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { checkReauthRequired, performReauth, logSensitiveAction } from '@/lib/auth/reauth';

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
      const { prodConsole } = await import("@/lib/production-logger");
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

    checkReauth();
  }, [user, options.entityType, checkReauth]);

  const reauth = async (password: string): Promise<{ success: boolean; error?: string }> => {
    if (!user) {
      return { success: false, error: 'Not authenticated' };
    }

    setIsReauthing(true);
    try {
      const result = await performReauth(password);

      if (result.success) {
        setIsReauthRequired(false);

        // Log successful reauth
        await logSensitiveAction(
          user.id,
          options.actionType || 'view',
          options.entityType,
          options.entityId || null,
          true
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
