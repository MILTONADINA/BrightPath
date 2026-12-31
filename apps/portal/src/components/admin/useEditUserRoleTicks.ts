/**
 * The role boxes of Edit User: the roles they are measured against, and the
 * boxes the person changed. A failed save may still have been stored, so from
 * then on that person's roles are read again and only the changed boxes are
 * replayed on the new read.
 */
import { useCallback, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { canonicalRoleNames } from './edit-user-role-policy';

const rolesKey = (userId: string | undefined) => ['edit-user-roles', userId];

export function useEditUserRoleTicks(
  user: { id: string; user_roles: Array<{ role: string }> } | null,
  open: boolean
) {
  const queryClient = useQueryClient();
  const [changes, setChanges] = useState<Record<string, boolean>>({});
  const [failedFor, setFailedFor] = useState<ReadonlySet<string>>(new Set());
  const needsRead = !!user && failedFor.has(user.id);
  const read = useQuery({
    queryKey: rolesKey(user?.id),
    queryFn: async () => {
      const response = await backendApi.get(`/user-roles/${user?.id}`);
      return canonicalRoleNames(response.data);
    },
    enabled: open && needsRead,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  useEffect(() => setChanges({}), [user]);

  // Read, with no newer read under way, paused or failed.
  const isReady = !needsRead || (read.isSuccess && read.fetchStatus === 'idle');
  const shownRoles = (needsRead && read.data) || canonicalRoleNames(user?.user_roles ?? []);
  const selectedRoles = [
    ...shownRoles.filter((role) => changes[role] !== false),
    ...Object.keys(changes).filter((role) => changes[role] && !shownRoles.includes(role)),
  ];

  const toggleRole = (role: string) => {
    const next = !selectedRoles.includes(role);
    setChanges((prior) => {
      const updated = { ...prior, [role]: next };
      if (next === shownRoles.includes(role)) delete updated[role];
      return updated;
    });
  };

  const markSaveFailed = useCallback(
    (userId: string) => {
      setFailedFor((prior) => new Set(prior).add(userId));
      // Drops an earlier answer, and any read sent before the failed write.
      void queryClient.resetQueries({ queryKey: rolesKey(userId) });
      void queryClient.invalidateQueries({ queryKey: ['tenant-users'] });
    },
    [queryClient]
  );

  return {
    shownRoles,
    selectedRoles,
    toggleRole,
    markSaveFailed,
    isReady,
    needsRead,
    hasChanges: Object.keys(changes).length > 0,
    readFailed: needsRead && read.isError && read.fetchStatus === 'idle',
    retryRead: () => void read.refetch(),
  };
}
