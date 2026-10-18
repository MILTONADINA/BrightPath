/**
 * Hook to manage user security settings with database persistence
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as sessionsApi from '@/lib/api/sessions';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { requirePermission } from '@/lib/authorization/checkPermissions';

// Re-export types from API. `settings` is the caller's per-user preferences
// (2FA/session/privacy/alerts) — NOT the tenant password policy.
export type { UserSecurityPreferences } from '@/lib/api/sessions';
export type { UserSecurityPreferences as SecuritySettings } from '@/lib/api/sessions';

export function useSecuritySettings() {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['security-settings', user?.id],
    queryFn: async () => {
      if (!user?.id || !profile?.tenant_id) throw new Error('User not authenticated');
      return sessionsApi.fetchUserSecurityPreferences();
    },
    enabled: !!user?.id && !!profile?.tenant_id,
  });
  const settings = query.data;

  const updateSettings = useMutation({
    mutationFn: async (newSettings: Partial<sessionsApi.UserSecurityPreferences>) => {
      if (!user?.id || !profile?.tenant_id) throw new Error('User not authenticated');

      await requirePermission(user.id, 'update', 'security_settings');

      const result = await sessionsApi.updateUserSecurityPreferences(newSettings);

      await logAuditEvent({
        userId: user.id,
        tenantId: profile.tenant_id,
        action: 'security_settings.updated',
        entityType: 'security_settings',
        entityId: user.id,
        details: { settingsChanged: Object.keys(newSettings) },
      });

      return result;
    },
    onSuccess: async () => {
      toast.success('Security settings updated successfully');
      await queryClient.invalidateQueries({ queryKey: ['security-settings'] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to update settings: ${error.message}`);
    },
  });

  return {
    settings,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    updateSettings,
  };
}

// Re-export helper for components that need defaults
export { getDefaultSecuritySettings } from '@/lib/api/sessions';
