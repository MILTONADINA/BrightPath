import { useState, useEffect } from 'react';
import ErrorIcon from '@mui/icons-material/Error';
import ManageAccountsIcon from '@mui/icons-material/ManageAccounts';
import { z } from 'zod';
import { userEditSchema } from './edit-user-role-schema';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { withStepUp } from '@/lib/web-session/step-up-broker';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Box } from '@mui/material';
import { isStaleRoleSave, STALE_ROLES_MESSAGE } from '@/components/staff/role-set';
import { useEditedRoleSet } from './useEditedRoleSet';
import { EditUserRoleAssignments } from './EditUserRoleAssignments';
import { OfflineFormBoundary } from "@/components/offline/OfflineFormBoundary";

interface EditUserRoleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: {
    id: string;
    organization_id?: string | null;
    full_name: string;
    email: string;
    phone?: string;
    user_roles: Array<{ role: string }>;
  } | null;
}

/** One instance per opening, so every opening reads the roles again before any can be saved. */
export function EditUserRoleDialog(props: EditUserRoleDialogProps) {
  const [opening, setOpening] = useState({ open: props.open, count: 0 });
  if (opening.open !== props.open) {
    setOpening({ open: props.open, count: opening.count + (props.open ? 1 : 0) });
  }
  return <EditUserForm key={`${props.user?.id ?? ''}:${opening.count}`} {...props} />;
}

function EditUserForm({ open, onOpenChange, user }: EditUserRoleDialogProps) {
  const { profile, roles: actorRoles } = useAuth();
  const queryClient = useQueryClient();
  const roleSet = useEditedRoleSet(user, open);
  // The set a refused save was built on (BM-064), kept to show what changed.
  const [staleBase, setStaleBase] = useState<string[] | null>(null);
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
  });
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    if (user) {
      setFormData({
        full_name: user.full_name || '',
        email: user.email || '',
        phone: user.phone || '',
      });
      setValidationErrors({});
    }
  }, [user]);
  const updateUserMutation = useMutation({
    mutationFn: async ({
      roles,
      expectedRoles,
      organizationId,
      profileData,
    }: {
      roles: string[];
      expectedRoles: string[];
      organizationId?: string;
      profileData: typeof formData;
    }) => {
      if (!user || !profile?.tenant_id) {
        throw new Error('Required information missing');
      }

      await withStepUp('ROLE_GRANT', () => backendApi.put(`/user-roles/${user.id}/account`, {
        full_name: profileData.full_name,
        email: profileData.email || undefined,
        phone: profileData.phone || undefined,
        roles,
        expected_roles: expectedRoles,
        organization_id: organizationId,
      }));
    },
    onSuccess: () => {
      toast.success('User updated successfully');
      void queryClient.invalidateQueries({ queryKey: ['tenant-users'] });
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      void queryClient.invalidateQueries({ queryKey: ['staff-roles', user?.id] });
      onOpenChange(false);
    },
    onError: async (error: unknown, saved) => {
      // Refused as stale: read again and leave the next save to the person.
      if (isStaleRoleSave(error)) {
        setStaleBase(saved.expectedRoles);
        roleSet.readAgain();
        void queryClient.invalidateQueries({ queryKey: ['tenant-users'] });
        toast.error(STALE_ROLES_MESSAGE);
        return;
      }
      const errorMessage = (error as Error).message || 'Failed to update user';
      toast.error(errorMessage);
      const { prodConsole } = await import('@/lib/production-logger');
      prodConsole.error('Update user error:', error);
    },
  });
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationErrors({});
    if (!roleSet.isFresh || !roleSet.stored) return;
    // Validate form data
    try {
      userEditSchema.parse(formData);
      setStaleBase(null);
      updateUserMutation.mutate({
        roles: roleSet.selected,
        expectedRoles: roleSet.stored,
        organizationId: roleSet.organizationId,
        profileData: formData,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors: Record<string, string> = {};
        error.issues.forEach((zodError) => {
          if (zodError.path[0]) {
            errors[zodError.path[0].toString()] = zodError.message;
          }
        });
        setValidationErrors(errors);
        toast.error('Please fix the validation errors');
      }
    }
  };
  if (!user) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ManageAccountsIcon sx={{ height: 20, width: 20 }} />
            Edit User
          </DialogTitle>
          <DialogDescription>Update user information and role assignments</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <Box sx={{ py: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {Object.keys(validationErrors).length > 0 && (
              <Alert variant="destructive">
                <ErrorIcon sx={{ height: 16, width: 16 }} />
                <AlertDescription>Please fix the errors below before submitting</AlertDescription>
              </Alert>
            )}

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="full_name">
                Full Name{' '}
                <Box component="span" sx={{ color: 'error.main' }}>
                  *
                </Box>
              </Label>
              <Input
                id="full_name"
                value={formData.full_name}
                onChange={(e) => {
                  setFormData({ ...formData, full_name: e.target.value });
                  if (validationErrors.full_name) {
                    setValidationErrors({ ...validationErrors, full_name: '' });
                  }
                }}
                placeholder="John Doe"
                required
                sx={
                  validationErrors.full_name
                    ? {
                        '& .MuiOutlinedInput-notchedOutline': {
                          borderColor: 'error.main',
                        },
                      }
                    : undefined
                }
              />
              {validationErrors.full_name && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                  {validationErrors.full_name}
                </Box>
              )}
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="email">
                Email Address{' '}
                <Box component="span" sx={{ color: 'error.main' }}>
                  *
                </Box>
              </Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                disabled
                placeholder="john@example.com"
                required
                sx={
                  validationErrors.email
                    ? {
                        '& .MuiOutlinedInput-notchedOutline': {
                          borderColor: 'error.main',
                        },
                      }
                    : undefined
                }
              />
              {validationErrors.email && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                  {validationErrors.email}
                </Box>
              )}
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                type="tel"
                value={formData.phone}
                onChange={(e) => {
                  setFormData({ ...formData, phone: e.target.value });
                  if (validationErrors.phone) {
                    setValidationErrors({ ...validationErrors, phone: '' });
                  }
                }}
                placeholder="+254712345678"
                sx={
                  validationErrors.phone
                    ? {
                        '& .MuiOutlinedInput-notchedOutline': {
                          borderColor: 'error.main',
                        },
                      }
                    : undefined
                }
              />
              {validationErrors.phone && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                  {validationErrors.phone}
                </Box>
              )}
            </Box>

            <EditUserRoleAssignments actorRoles={actorRoles} roleSet={roleSet} staleBase={staleBase} />
          </Box>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <OfflineFormBoundary workflowId="users.account.edit" dataClass="user_account"><Button type="submit" disabled={updateUserMutation.isPending || !roleSet.isFresh}>
              {updateUserMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button></OfflineFormBoundary>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
