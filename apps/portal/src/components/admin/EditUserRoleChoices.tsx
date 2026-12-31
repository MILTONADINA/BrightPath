import Box from '@mui/material/Box';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { USER_ROLES } from '@/lib/constants/roles';
import { autofillTokenFor } from '@/lib/form-autofill-policy';

interface EditUserRoleChoicesProps {
  selectedRoles: string[];
  /** The assignment ceiling; a held role above it stays shown, ticked and protected. */
  canManage: (role: string) => boolean;
  locked: boolean;
  onToggle: (role: string) => void;
}

export function EditUserRoleChoices({
  selectedRoles,
  canManage,
  locked,
  onToggle,
}: EditUserRoleChoicesProps) {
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
      {USER_ROLES.filter((role) => canManage(role.value) || selectedRoles.includes(role.value)).map(
        (role) => {
          const manageable = canManage(role.value);
          return (
            <Box
              key={role.value}
              sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}
            >
              <Checkbox
                id={`role-${role.value}`}
                checked={selectedRoles.includes(role.value)}
                onCheckedChange={() => onToggle(role.value)}
                disabled={!manageable || locked}
                inputProps={{ autoComplete: autofillTokenFor('role', 'off') }}
              />
              <Box
                component="label"
                htmlFor={`role-${role.value}`}
                sx={{ fontSize: '0.875rem', fontWeight: 500, cursor: 'pointer' }}
              >
                {role.label}
                {!manageable ? ' (protected)' : ''}
              </Box>
            </Box>
          );
        }
      )}
    </Box>
  );
}
