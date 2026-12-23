import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { Box } from '@mui/material';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { USER_ROLES } from '@/lib/constants/roles';
import { autofillTokenFor } from '@/lib/form-autofill-policy';
import { StaleRolesNotice } from '@/components/staff/StaleRolesNotice';
import { canActorManageRole } from './edit-user-role-policy';
import type { useEditedRoleSet } from './useEditedRoleSet';

interface EditUserRoleAssignmentsProps {
  actorRoles: Array<{ role?: string }>;
  roleSet: ReturnType<typeof useEditedRoleSet>;
  /** The set a refused save was built on; null when none was refused. */
  staleBase: string[] | null;
}

export function EditUserRoleAssignments({
  actorRoles,
  roleSet,
  staleBase,
}: EditUserRoleAssignmentsProps) {
  const { selected, isFresh, failed, retry, stored } = roleSet;
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        pt: 2,
        borderTop: 1,
        borderColor: 'divider',
      }}
    >
      <Label>Assigned Roles</Label>
      {staleBase ? <StaleRolesNotice before={staleBase} after={isFresh ? stored : null} /> : null}
      {failed ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={retry} sx={{ minHeight: 48 }}>
              Retry
            </Button>
          }
        >
          Could not load. Try again.
        </Alert>
      ) : null}
      {isFresh && roleSet.holdsOtherSchools ? (
        <Alert severity="info" role="status">
          This person also holds roles that this form does not change. Use Manage roles under Staff
          for a particular school.
        </Alert>
      ) : null}
      {USER_ROLES.filter(
        (role) => canActorManageRole(actorRoles, role.value) || selected.includes(role.value)
      ).map((role) => {
        const canManage = canActorManageRole(actorRoles, role.value);
        return (
          <Box
            key={role.value}
            sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}
          >
            <Checkbox
              id={`role-${role.value}`}
              checked={selected.includes(role.value)}
              onCheckedChange={() => roleSet.toggle(role.value)}
              disabled={!canManage || !isFresh}
              inputProps={{ autoComplete: autofillTokenFor('role', 'off') }}
            />
            <Box
              component="label"
              htmlFor={`role-${role.value}`}
              sx={{ fontSize: '0.875rem', fontWeight: 500, cursor: 'pointer' }}
            >
              {role.label}
              {!canManage ? ' (protected)' : ''}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}
