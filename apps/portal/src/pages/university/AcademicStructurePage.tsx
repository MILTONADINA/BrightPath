import { useState } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress,
  MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { structureWriter, structurePage, type Change, type Picker, type Unit } from '@/lib/api/university/academic-structure';
import { ReadFailed, WriteRefused } from './course-catalogue/CatalogueFailure';

function useUnits(kind: Picker) {
  const { user, profile } = useAuth();
  const query = useInfiniteQuery({
    queryKey: ['academic-structure', profile?.tenant_id, user?.id, kind],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => structurePage(kind, pageParam),
    getNextPageParam: ({ pageInfo }) => pageInfo.hasMore ? pageInfo.nextCursor : undefined,
  });
  return { ...query, rows: query.data?.pages.flatMap(page => page.items) ?? [], kind };
}

function More({ list }: { list: ReturnType<typeof useUnits> }) {
  if (!list.hasNextPage) return null;
  return <Button disabled={list.isFetching} onClick={() => void list.fetchNextPage()}>
    Load more {list.kind}
  </Button>;
}

function Choice({ label, rows, value, choose }: {
  label: string; rows: Unit[]; value: string; choose: (id: string) => void;
}) {
  return <TextField select label={label} value={value} onChange={event => choose(event.target.value)}>
    {rows.map(row => <MenuItem key={row.id} value={row.id}>
      {row.name}{row.code && ` (${row.code})`}
    </MenuItem>)}
  </TextField>;
}

function Create({ parent, faculty, busy, save }: {
  parent: string; faculty: boolean; busy: boolean; save: (change: Change) => void;
}) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const label = faculty ? 'Faculty' : 'Department';
  return <Stack spacing={2} component="form" onSubmit={event => {
    event.preventDefault();
    save({ action: 'create', resource: faculty ? 'faculties' : 'departments', parent, name: name.trim(), code });
  }}>
    <TextField required label={`${label} name`} value={name} onChange={e => setName(e.target.value)} />
    <TextField required label={`${label} code`} value={code} helperText="Uppercase letters and numbers only"
      onChange={e => setCode(e.target.value.toUpperCase())} />
    <Button variant="contained" type="submit" disabled={busy || !name.trim() || !/^[A-Z0-9]+$/.test(code)}>
      Create {label.toLowerCase()}
    </Button>
  </Stack>;
}

type Target = { unit: Unit; resource: 'faculties' | 'departments'; end: boolean };

export default function AcademicStructurePage() {
  const client = useQueryClient();
  const schools = useUnits('schools');
  const faculties = useUnits('faculties');
  const departments = useUnits('departments');
  const [schoolId, setSchool] = useState('');
  const [facultyId, setFaculty] = useState('');
  const [target, setTarget] = useState<Target | null>(null);
  const [name, setName] = useState('');
  const [revision, setRevision] = useState(0);
  const [save] = useState(structureWriter);
  const write = useMutation({
    mutationFn: save,
    onSuccess: () => {
      setTarget(null);
      setRevision(n => n + 1);
    },
    onSettled: async () => {
      await client.invalidateQueries({ queryKey: ['academic-structure'] });
      await client.invalidateQueries({ queryKey: ['university', 'course-catalogue', 'departments'] });
    },
  });
  const start = (next: Target) => { write.reset(); setName(next.unit.name); setTarget(next); };
  const lists = [schools, faculties, departments];
  const failed = lists.find(list => list.isError);
  const school = schools.rows.find(row => row.id === schoolId);
  const options = faculties.rows.filter(row => row.organization_id === school?.id);
  const faculty = options.find(row => row.id === facultyId);
  const children = departments.rows.filter(row => row.faculty_id === faculty?.id);
  const busy = write.isPending;
  return <Stack spacing={3} sx={{ p: 3, maxWidth: 680, mx: 'auto' }}>
    <Typography variant="h4" component="h1">Academic structure</Typography>
    {failed ? <ReadFailed error={failed.error} retry={() => void failed.refetch()} />
      : lists.some(list => list.isPending) ? <LinearProgress aria-label="Loading academic structure" />
        : schools.rows.length === 0 ? <Alert severity="info">No school is available for this duty.</Alert> : <>
          <Choice label="School" rows={schools.rows} value={school?.id ?? ''} choose={id => { setSchool(id); setFaculty(''); }} />
          <More list={schools} />
          {school && <>
            <Typography variant="h5" component="h2">Faculties</Typography>
            <Create key={`${school.id}-${revision}`} faculty parent={school.id} busy={busy} save={write.mutate} />
            {options.length ? <Choice label="Faculty" rows={options} value={faculty?.id ?? ''} choose={setFaculty} />
              : <Alert severity="info">No faculties in the loaded pages for this school.</Alert>}
            <More list={faculties} />
            {faculty && <>
              <Button disabled={busy} onClick={() => start({ unit: faculty, resource: 'faculties', end: false })}>Rename faculty</Button>
              <Typography variant="h5" component="h2">Departments</Typography>
              <Create key={`${faculty.id}-${revision}`} faculty={false} parent={faculty.id} busy={busy} save={write.mutate} />
              {!children.length && <Alert severity="info">No departments in the loaded pages for this faculty.</Alert>}
              {children.map(unit => <Stack key={unit.id} direction="row" alignItems="center" spacing={1}>
                <Typography sx={{ flexGrow: 1 }}>{unit.name} ({unit.code})</Typography>
                <Button aria-label={`Rename ${unit.name}`} disabled={busy}
                  onClick={() => start({ unit, resource: 'departments', end: false })}>Rename</Button>
                <Button aria-label={`End ${unit.name}`} color="warning" disabled={busy}
                  onClick={() => start({ unit, resource: 'departments', end: true })}>End</Button>
              </Stack>)}
              <More list={departments} />
            </>}
          </>}
        </>}
    {write.isError && !target && <WriteRefused error={write.error} />}
    {write.isSuccess && <Alert severity="success">Change saved.</Alert>}
    {target && <Dialog open aria-labelledby="structure-action" onClose={() => !busy && setTarget(null)}>
      <DialogTitle id="structure-action">{target.end ? 'End' : 'Rename'} {target.unit.name}</DialogTitle>
      <DialogContent>
        {target.end ? 'Only an empty department without course history or assigned people can be removed.'
          : <TextField margin="normal" label="New name" value={name} onChange={e => setName(e.target.value)} />}
        {write.isError && <WriteRefused error={write.error} />}
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={() => setTarget(null)}>Cancel</Button>
        <Button disabled={busy || (!target.end && !name.trim())} onClick={() => write.mutate(target.end
          ? { action: 'end', resource: 'departments', id: target.unit.id }
          : { action: 'rename', resource: target.resource, id: target.unit.id, name: name.trim() })}>
          {target.end ? 'End department' : 'Save name'}
        </Button>
      </DialogActions>
    </Dialog>}
  </Stack>;
}
