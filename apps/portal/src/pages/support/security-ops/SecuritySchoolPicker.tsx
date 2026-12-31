/**
 * Feature 33 AC-SCHOOL-LIST, AC-SCHOOL-PICK: a person with security authority
 * at several schools picks one of exactly those. Nothing is typed.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { Alert, Button, MenuItem, TextField } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { securitySchool } from './securitySchool';
import { unwrapSecurityOps } from './security-ops-types';

interface School {
  id: string;
  label: string;
}

/** `quiet`: the page already says a read failed, with its own way to retry. */
export function SecuritySchoolPicker({ quiet = false }: { quiet?: boolean }) {
  const client = useQueryClient();
  const chosen = useSyncExternalStore(securitySchool.subscribe, securitySchool.get);
  const schools = useQuery({
    queryKey: ['security-schools'],
    queryFn: async () => {
      const res = await backendApi.get('/security-ops/my-schools');
      return unwrapSecurityOps<{ data: School[] }>(res.data)?.data ?? [];
    },
    retry: false,
  });
  const list = schools.data;

  const choose = (id: string | null) => {
    securitySchool.set(id);
    void client.resetQueries({ queryKey: ['security-ops'] });
  };

  useEffect(() => {
    if (!list) return;
    // One school: that one. A choice that is no longer the caller's is dropped.
    const next = list.length === 1 ? list[0].id : list.some((s) => s.id === chosen) ? chosen : null;
    if (next !== chosen) choose(next);
  });

  if (schools.isError) {
    return quiet ? null : (
      <Alert
        severity="error"
        role="alert"
        sx={{ my: 2 }}
        action={
          <Button color="inherit" onClick={() => void schools.refetch()} sx={{ minHeight: 48 }}>
            Reload schools
          </Button>
        }
      >
        Could not load your schools. Try again.
      </Alert>
    );
  }
  if (!list || list.length < 2) return null;
  return (
    <TextField
      select
      fullWidth
      label="School"
      value={list.some((s) => s.id === chosen) ? chosen : ''}
      onChange={(event) => choose(event.target.value)}
      helperText={chosen ? undefined : 'Choose the school to work in.'}
      sx={{ my: 2 }}
    >
      {list.map((school) => (
        <MenuItem key={school.id} value={school.id} sx={{ minHeight: 48 }}>
          {school.label}
        </MenuItem>
      ))}
    </TextField>
  );
}
