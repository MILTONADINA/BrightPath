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
}

/** One instance per person: a pending or late save never reaches the next one's dialog. */
export function ManageRolesDialog(props: ManageRolesDialogProps) {
  return <PersonRolesDialog key={`${props.userId}:${props.organizationId ?? ''}`} {...props} />;
}

function PersonRolesDialog({
  open,
  onOpenChange,
  userId,
  organizationId,
}: ManageRolesDialogProps) {
  const queryClient = useQueryClient();
  const [pendingRoles, setPendingRoles] = useState<string[] | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  // Fetch current roles
  const {
    data: currentRoles,
    isLoading,
    isError,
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

  // Read from the client, so reopening a person still finds their pending save.
  const saveKey = ['staff-roles-save', userId, organizationId];
  const isSaving = useIsMutating({ mutationKey: saveKey }) > 0;

  // Update roles mutation
  const updateRolesMutation = useMutation({
    mutationKey: saveKey,
    mutationFn: async ({ userId, organizationId, roles }: RoleSave) => {
      await withStepUp('ROLE_GRANT', () => backendApi.put(`/user-roles/${userId}`, {
        roles,
        organization_id: organizationId,
      }));
    },
    onSuccess: (_data, saved) => {
      toast.success('Roles updated successfully');
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['staff'] }),
        queryClient.invalidateQueries({
        queryKey: ['staff-roles', saved.userId, saved.organizationId],
      }),
      ]);
    },
    onError: (err: unknown) => {
      prodConsole.error('Error updating roles:', err);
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

      setPendingRoles(newRoles);
      setHasChanges(true);
    },
    [pendingRoles, currentRoles],
  );

  // Save changes
  const handleSave = useCallback(() => {
    if (pendingRoles) {
      updateRolesMutation.mutate(
        { userId, organizationId, roles: pendingRoles },
        {
          // Skipped once this person's instance has gone, so it cannot close another's.
          onSuccess: () => {
            setPendingRoles(null);
            setHasChanges(false);
            onOpenChange(false);
          },
        },
      );
    }
  }, [pendingRoles, updateRolesMutation, userId, organizationId, onOpenChange]);

  // Cancel and reset
  const handleCancel = useCallback(() => {
    setPendingRoles(null);
    setHasChanges(false);
    onOpenChange(false);
  }, [onOpenChange]);

  // Escape and a backdrop click arrive here; unsaved ticks do not outlive them.
  const handleOpenChange = useCallback(
    (newOpen: boolean) => {
      setPendingRoles(null);
      setHasChanges(false);
      onOpenChange(newOpen);
    },
    [onOpenChange],
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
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
                  disabled={isSaving}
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

        <DialogFooter sx={{ gap: 1 }}>
          <Button
            variant="outline"
            onClick={handleCancel}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={!hasChanges || isSaving}
          >
            {isSaving ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
