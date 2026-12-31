import Alert from '@mui/material/Alert';
import { USER_ROLES } from '@/lib/constants/roles';

/** After a refused or unconfirmed role save the ticks are still the request, so say what is stored. */
export function RolesOnRecord({ roles, isReading }: { roles: string[]; isReading: boolean }) {
  const names = roles
    .map((role) => USER_ROLES.find(({ value }) => value === role)?.label ?? role)
    .join(', ');
  return (
    <Alert severity="info">
      {isReading
        ? 'Reading the roles on record…'
        : `Roles on record now: ${names || 'none'}. The ticks show the change you asked for.`}
    </Alert>
  );
}
