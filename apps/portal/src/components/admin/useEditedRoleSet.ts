import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { rolesIn, soleSchool, type RoleRow } from '@/components/staff/role-set';
import { canonicalRoleNames } from './edit-user-role-policy';

interface EditedUser {
  id: string;
  organization_id?: string | null;
  user_roles: Array<{ role: string }>;
}

/**
 * BM-064: Edit User replaces one school's role set, so it reads that set from
 * the server and builds on it. The directory row it was opened from mixes every
 * school's roles; it only fills the locked boxes until the read arrives.
 */
export function useEditedRoleSet(user: EditedUser | null, open: boolean) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<{ base: RoleRow[]; roles: string[] } | null>(null);
  const queryKey = ['user-role-rows', user?.id];
  const read = useQuery({
    queryKey,
    queryFn: async () =>
      ((await backendApi.get(`/user-roles/${user?.id}`)).data || []) as RoleRow[],
    enabled: open && !!user,
    refetchOnMount: 'always',
  });

  const rows = read.data;
  // With no school named, a person whose rows all sit in one school is edited there.
  const organizationId = user?.organization_id || (rows ? soleSchool(rows) : undefined);
  const stored = rows ? rolesIn(rows, organizationId) : null;
  const selected =
    draft && draft.base === rows
      ? draft.roles
      : canonicalRoleNames(stored ? stored.map((role) => ({ role })) : (user?.user_roles ?? []));

  return {
    organizationId,
    stored,
    selected,
    isFresh: read.isSuccess && read.isFetchedAfterMount && !read.isFetching,
    failed: read.isError,
    retry: () => void read.refetch(),
    holdsOtherSchools: !!rows && rows.length > rolesIn(rows, organizationId).length,
    toggle: (role: string) => {
      if (!rows) return;
      const next = selected.includes(role)
        ? selected.filter((held) => held !== role)
        : [...selected, role];
      setDraft({ base: rows, roles: next });
    },
    // Cancel first: a read sent before the refusal must not count as the new one.
    readAgain: () => {
      setDraft(null);
      void queryClient
        .cancelQueries({ queryKey })
        .then(() => queryClient.invalidateQueries({ queryKey }));
    },
  };
}
