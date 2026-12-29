import { useState, useCallback, useEffect, useMemo } from 'react';
import Box from '@mui/material/Box';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { withStepUp } from '@/lib/web-session/step-up-broker';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { USER_ROLES } from '@/lib/constants/roles';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import { prodConsole } from '@/lib/production-logger';
import { RoleChangeUnconfirmed } from './RoleChangeUnconfirmed';
import { RolesOnRecord } from './RolesOnRecord';
import { useRoleChangeOutcome } from './useRoleChangeOutcome';

// Constants
const QUERY_STALE_TIME = 5 * 60 * 1000; // 5 minutes

interface ManageRolesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  organizationId?: string;
}

export function ManageRolesDialog({
  open,
  onOpenChange,
  userId,
  organizationId,
}: ManageRolesDialogProps) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<{
    subject: string;
    roles: string[];
    saveFailed?: boolean;
  } | null>(null);
  // The PUT replaces the whole set: ticks belong to one person and one opening.
  const subject = `${userId}|${organizationId ?? ''}`;
  const ownDraft = draft?.subject === subject ? draft : null;
  const pendingRoles = ownDraft?.roles ?? null;
  useEffect(() => {
    if (!open) setDraft(null);
  }, [open]);
  const outcome = useRoleChangeOutcome(userId, open);

  // Fetch current roles
  const {
    data: currentRoles,
    isLoading,
    isError,
    isFetching,
    error,
  } = useQuery({
    queryKey: ['staff-roles', userId, organizationId],
    queryFn: async () => {
      const response = await backendApi.get(`/user-roles/${userId}`);
      return (response.data || [])
        .filter(
          (row: { organization_id?: string | null }) =>
            (row.organization_id ?? undefined) === organizationId,
        )
        .map((row: { role: string }) => row.role) as string[];
    },
    enabled: open && !!userId,
    staleTime: QUERY_STALE_TIME,
  });

  // Selected roles (pending or current)
  const selectedRoles = useMemo(() => {
    return pendingRoles ?? currentRoles ?? [];
  }, [pendingRoles, currentRoles]);

  // Update roles mutation
  const updateRolesMutation = useMutation({
    mutationFn: async (roles: string[]) => {
      await withStepUp('ROLE_GRANT', () => backendApi.put(`/user-roles/${userId}`, {
        roles,
        organization_id: organizationId,
      }, { ownOutcomeNotice: true }));
    },
    onMutate: outcome.reset,
    onSuccess: () => {
      toast.success('Roles updated successfully');
      setDraft(null);
      onOpenChange(false);
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['staff'] }),
        queryClient.invalidateQueries({
        queryKey: ['staff-roles', userId, organizationId],
      }),
      ]);
    },
    onError: (err: unknown) => {
      prodConsole.error('Error updating roles:', err);
      setDraft((failed) => failed && { ...failed, saveFailed: true });
      if (outcome.handleUnknown(err, [['staff'], ['staff-roles', userId, organizationId]])) return;
      void queryClient.invalidateQueries({ queryKey: ['staff-roles', userId, organizationId] });
      const message =
        err instanceof Error ? err.message : 'Failed to update roles';
      toast.error(message);
    },
  });

  // Handle role toggle (batch changes locally)
  const handleToggleRole = useCallback(
    (role: string, checked: boolean) => {
      const currentSelected = pendingRoles ?? currentRoles ?? [];
      const newRoles = checked
        ? [...currentSelected, role]
        : currentSelected.filter((r) => r !== role);

      setDraft({ ...ownDraft, subject, roles: newRoles });
    },
    [pendingRoles, currentRoles, ownDraft, subject],
  );

  // Save changes
  const handleSave = useCallback(() => {
    if (pendingRoles) {
      updateRolesMutation.mutate(pendingRoles);
    }
  }, [pendingRoles, updateRolesMutation]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Manage Staff Roles</DialogTitle>
          <DialogDescription>
            Assign or remove roles for this staff member. Click Save to apply
            changes.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {[...Array(5)].map((_, i) => (
              <Skeleton
                key={`skeleton-${i}`}
                sx={{ height: 40, width: '100%' }}
              />
            ))}
          </Box>
        ) : isError ? (
          <Alert variant="destructive">
            <ErrorOutlineIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Failed to load roles:{' '}
              {error instanceof Error ? error.message : 'Unknown error'}
            </AlertDescription>
          </Alert>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {USER_ROLES.map((role) => (
              <Box
                key={role.value}
                sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
              >
                <Checkbox
                  id={`role-${role.value}`}
                  checked={selectedRoles.includes(role.value)}
                  onCheckedChange={(checked) =>
                    handleToggleRole(role.value, checked as boolean)
                  }
                  disabled={updateRolesMutation.isPending}
                  aria-describedby={`role-desc-${role.value}`}
                />
                <Label
                  htmlFor={`role-${role.value}`}
                  sx={{ cursor: 'pointer', fontWeight: 400 }}
                >
                  {role.label}
                </Label>
              </Box>
            ))}
          </Box>
        )}

        <RoleChangeUnconfirmed show={outcome.unconfirmed} />
        {ownDraft?.saveFailed && currentRoles && !isError && (
          <RolesOnRecord roles={currentRoles} isReading={isFetching} />
        )}

        <DialogFooter sx={{ gap: 1 }}>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={updateRolesMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={!pendingRoles || updateRolesMutation.isPending}
          >
            {updateRolesMutation.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
