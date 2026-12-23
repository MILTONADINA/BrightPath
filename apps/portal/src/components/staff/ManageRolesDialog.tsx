import { useState, useCallback, useMemo } from 'react';
import Box from '@mui/material/Box';
import { useQuery, useMutation, useQueryClient, useIsMutating } from '@tanstack/react-query';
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
import { isStaleRoleSave, rolesIn, STALE_ROLES_MESSAGE } from './role-set';
import { StaleRolesNotice } from './StaleRolesNotice';

// Constants
const QUERY_STALE_TIME = 5 * 60 * 1000; // 5 minutes

interface ManageRolesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  organizationId?: string;
}

/** A pressed save names its own person and school, whoever is on screen when it is sent. */
interface RoleSave {
  userId: string;
  organizationId?: string;
  roles: string[];
  /** The set the ticks were made on (BM-064). */
  expectedRoles: string[];
}

/**
 * One instance per person and per opening: a pending or late save never reaches the
 * next one's dialog, and every opening reads the roles again before any can be saved.
 */
export function ManageRolesDialog(props: ManageRolesDialogProps) {
  const [opening, setOpening] = useState({ open: props.open, count: 0 });
  if (opening.open !== props.open) {
    setOpening({ open: props.open, count: opening.count + (props.open ? 1 : 0) });
  }
  return (
    <PersonRolesDialog
      key={`${props.userId}:${props.organizationId ?? ''}:${opening.count}`}
      {...props}
    />
  );
}

function PersonRolesDialog({ open, onOpenChange, userId, organizationId }: ManageRolesDialogProps) {
  const queryClient = useQueryClient();
  // Ticks, with the read they were made on.
  const [draft, setDraft] = useState<{ base: string[]; roles: string[] } | null>(null);
  // The set a refused save was built on, kept to show what changed.
  const [staleBase, setStaleBase] = useState<string[] | null>(null);

  // Fetch current roles
  const {
    data: currentRoles,
    isLoading,
    isError,
    error,
    isSuccess,
    isFetching,
    isFetchedAfterMount,
  } = useQuery({
    queryKey: ['staff-roles', userId, organizationId],
    queryFn: async () => {
      const response = await backendApi.get(`/user-roles/${userId}`);
      return rolesIn(response.data || [], organizationId);
    },
    enabled: open && !!userId,
    staleTime: QUERY_STALE_TIME,
    // A save replaces the whole set, so a cached copy is never enough to build one on.
    refetchOnMount: 'always',
  });

  // Read by this opening, with no newer read under way or failed.
  const isFresh = isSuccess && isFetchedAfterMount && !isFetching;
  // Ticks made on a set the server no longer reports are dropped, never saved.
  const pendingRoles = draft && draft.base === currentRoles ? draft.roles : null;
  const hasChanges = pendingRoles !== null;

  // Selected roles (pending or current)
  const selectedRoles = useMemo(() => {
    return pendingRoles ?? currentRoles ?? [];
  }, [pendingRoles, currentRoles]);

  // Read from the client, so reopening a person still finds their pending save.
  const saveKey = ['staff-roles-save', userId, organizationId];
  const isSaving = useIsMutating({ mutationKey: saveKey }) > 0;

  // Cancel first: invalidation alone can leave a read sent before this write in flight.
  const readAgain = (saved: RoleSave) => {
    const queryKey = ['staff-roles', saved.userId, saved.organizationId];
    void queryClient
      .cancelQueries({ queryKey })
      .then(() => queryClient.invalidateQueries({ queryKey }));
  };

  // Update roles mutation
  const updateRolesMutation = useMutation({
    mutationKey: saveKey,
    mutationFn: async ({ userId, organizationId, roles, expectedRoles }: RoleSave) => {
      await withStepUp('ROLE_GRANT', () =>
        backendApi.put(`/user-roles/${userId}`, {
          roles,
          expected_roles: expectedRoles,
          organization_id: organizationId,
        })
      );
    },
    onSuccess: (_data, saved) => {
      toast.success('Roles updated successfully');
      void queryClient.invalidateQueries({ queryKey: ['staff'] });
      readAgain(saved);
    },
    onError: (err: unknown, saved) => {
      prodConsole.error('Error updating roles:', err);
      // Refused as stale: read again and leave the next save to the person.
      if (isStaleRoleSave(err)) {
        toast.error(STALE_ROLES_MESSAGE);
        readAgain(saved);
        return;
      }
      const message = err instanceof Error ? err.message : 'Failed to update roles';
      toast.error(message);
    },
  });

  // Handle role toggle (batch changes locally)
  const handleToggleRole = useCallback(
    (role: string, checked: boolean) => {
      if (!currentRoles) return;
      const newRoles = checked ? [...selectedRoles, role] : selectedRoles.filter((r) => r !== role);

      setDraft({ base: currentRoles, roles: newRoles });
    },
    [selectedRoles, currentRoles]
  );

  // Save changes
  const handleSave = useCallback(() => {
    if (pendingRoles && draft) {
      setStaleBase(null);
      updateRolesMutation.mutate(
        { userId, organizationId, roles: pendingRoles, expectedRoles: draft.base },
        {
          // Skipped once this person's instance has gone, so it cannot close another's.
          onSuccess: () => {
            setDraft(null);
            onOpenChange(false);
          },
          onError: (err, saved) => {
            if (!isStaleRoleSave(err)) return;
            setDraft(null);
            setStaleBase(saved.expectedRoles);
          },
        }
      );
    }
  }, [pendingRoles, draft, updateRolesMutation, userId, organizationId, onOpenChange]);

  // Cancel and reset
  const handleCancel = useCallback(() => {
    setDraft(null);
    onOpenChange(false);
  }, [onOpenChange]);

  // Escape and a backdrop click arrive here; unsaved ticks do not outlive them.
  const handleOpenChange = useCallback(
    (newOpen: boolean) => {
      setDraft(null);
      onOpenChange(newOpen);
    },
    [onOpenChange]
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Manage Staff Roles</DialogTitle>
          <DialogDescription>
            Assign or remove roles for this staff member. Click Save to apply changes.
          </DialogDescription>
        </DialogHeader>

        {staleBase ? (
          <StaleRolesNotice before={staleBase} after={isFresh ? (currentRoles ?? null) : null} />
        ) : null}

        {isLoading ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {[...Array(5)].map((_, i) => (
              <Skeleton key={`skeleton-${i}`} sx={{ height: 40, width: '100%' }} />
            ))}
          </Box>
        ) : isError ? (
          <Alert variant="destructive">
            <ErrorOutlineIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Failed to load roles: {error instanceof Error ? error.message : 'Unknown error'}
            </AlertDescription>
          </Alert>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {USER_ROLES.map((role) => (
              <Box key={role.value} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Checkbox
                  id={`role-${role.value}`}
                  checked={selectedRoles.includes(role.value)}
                  onCheckedChange={(checked) => handleToggleRole(role.value, checked as boolean)}
                  disabled={isSaving || !isFresh}
                  aria-describedby={`role-desc-${role.value}`}
                />
                <Label htmlFor={`role-${role.value}`} sx={{ cursor: 'pointer', fontWeight: 400 }}>
                  {role.label}
                </Label>
              </Box>
            ))}
          </Box>
        )}

        <DialogFooter sx={{ gap: 1 }}>
          <Button variant="outline" onClick={handleCancel} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!hasChanges || isSaving || !isFresh}>
            {isSaving ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
