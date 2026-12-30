/** Chooses one of the signed-in person's schools by name; no id is typed. */
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useAuth } from '@/contexts/AuthContext';
import { listIdentityContexts } from '@/lib/api/identity/identity-api';
import { authorizedSchoolsOf } from '@/lib/auth/current-school';

export function SchoolSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const auth = useAuth();
  const schools = authorizedSchoolsOf(auth.profile, auth.grantSchools ?? []);
  const names = useQuery({
    queryKey: ['school-record', 'school-names', auth.user?.id],
    queryFn: () => listIdentityContexts(),
  });
  const only = schools.length === 1 ? schools[0] : null;
  useEffect(() => {
    if (!value && only) onChange(only);
  }, [value, only, onChange]);

  const label = (id: string, index: number) =>
    names.data?.items.find((item) => item.organization_id === id)?.display_name ??
    `School ${index + 1}`;

  return (
    <TextField
      select
      fullWidth
      label="School"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      helperText={schools.length === 0 ? 'You hold no school yet.' : undefined}
    >
      {schools.map((id, index) => (
        <MenuItem key={id} value={id} sx={{ minHeight: 48 }}>
          {label(id, index)}
        </MenuItem>
      ))}
    </TextField>
  );
}
