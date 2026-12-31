/**
 * The class teacher of each section (FR-001.d). The administrator picks a staff
 * member by name; no id is typed. Shown only while the teaching assignment
 * capability is admitted; the control is not the authorization.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import {
  assignClassTeacher,
  clearClassTeacher,
  fetchClassTeachers,
  type ClassTeacherSection,
} from '@/lib/api/academic-setup';
import { academicFailure, newAcademicIntentId } from '@/lib/api/academic-versions';
import { AcademicEmpty, AcademicFailureNotice, AcademicLoading } from './AcademicVersionStates';
import { useClassTeacherStaffChoices } from './academic-choice-hooks';
import { ServerChoiceField } from './ServerChoiceField';
import { SignedInOnly } from './SignedInOnly';

const QUERY_KEY = ['academic-class-teachers'];

export function ClassTeachersPanel({ online }: { online: boolean }) {
  return (
    <SignedInOnly>
      <AdmittedPanel online={online} />
    </SignedInOnly>
  );
}

function sectionName(row: ClassTeacherSection): string {
  const name = [row.class_name, row.section_name].filter(Boolean).join(' ');
  return row.academic_year_name ? `${name} (${row.academic_year_name})` : name;
}

function AdmittedPanel({ online }: { online: boolean }) {
  const admitted = useIsOperationAdmitted('BP-ACADEMIC-ASSIGNMENT-001');
  const sections = useInfiniteQuery({
    queryKey: QUERY_KEY,
    enabled: admitted && online,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => fetchClassTeachers(pageParam),
    getNextPageParam: (page) => page.meta.nextCursor ?? undefined,
    retry: false,
  });
  if (!admitted) return null;
  const rows = sections.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <Box component="section" aria-labelledby="class-teachers-title" sx={{ mt: 4 }}>
      <Typography id="class-teachers-title" component="h2" variant="h6" gutterBottom>
        Class teachers
      </Typography>
      {sections.isLoading && <AcademicLoading label="Loading class sections" />}
      {sections.isError && <AcademicFailureNotice failure={academicFailure(sections.error)} />}
      {sections.isSuccess && rows.length === 0 && <AcademicEmpty>No class sections yet.</AcademicEmpty>}
      {rows.length > 0 && (
        <Table aria-label="Class teachers" size="small">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Class section</TableCell>
              <TableCell scope="col">Class teacher</TableCell>
              <TableCell scope="col">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <SectionRow key={row.section_id} row={row} online={online} />
            ))}
          </TableBody>
        </Table>
      )}
      {sections.hasNextPage && (
        <Button disabled={!online || sections.isFetchingNextPage} onClick={() => void sections.fetchNextPage()}>
          Show more class sections
        </Button>
      )}
    </Box>
  );
}

/** Mounted only while a row is being changed, so the staff list is read on demand. */
function ClassTeacherChoice(props: { value: string; onChange: (id: string) => void; online: boolean; label: string }) {
  const staff = useClassTeacherStaffChoices(props.online);
  return (
    <ServerChoiceField label={props.label} value={props.value} onChange={props.onChange} list={staff}
      emptyText="No staff records at this school yet." />
  );
}

function SectionRow({ row, online }: { row: ClassTeacherSection; online: boolean }) {
  const queryClient = useQueryClient();
  const [choosing, setChoosing] = useState(false);
  const [staffId, setStaffId] = useState('');
  const name = sectionName(row);
  // One intent per reviewed action: a retry reuses it, a new choice replaces it.
  const [assignIntent, setAssignIntent] = useState(newAcademicIntentId);
  const [clearIntent, setClearIntent] = useState(newAcademicIntentId);
  const choose = (next: string) => {
    setStaffId(next);
    setAssignIntent(newAcademicIntentId());
  };
  const write = useMutation({
    mutationFn: (next: string | null) =>
      next
        ? assignClassTeacher(row.section_id, next, assignIntent)
        : clearClassTeacher(row.section_id, clearIntent),
    onSuccess: () => {
      setChoosing(false);
      setStaffId('');
      setAssignIntent(newAcademicIntentId());
      setClearIntent(newAcademicIntentId());
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
  });
  const busy = !online || write.isPending;
  return (
    <TableRow>
      <TableCell component="th" scope="row">
        {name}
      </TableCell>
      <TableCell>
        {row.teacher ? (row.teacher.display_name ?? 'Name not recorded') : 'No class teacher'}
      </TableCell>
      <TableCell>
        <Stack spacing={1} sx={{ minWidth: 220 }}>
          {write.isError && <AcademicFailureNotice failure={academicFailure(write.error)} />}
          {choosing ? (
            <>
              <ClassTeacherChoice value={staffId} onChange={choose} online={online} label={`Class teacher of ${name}`} />
              <Button variant="contained" disabled={busy || !staffId} onClick={() => write.mutate(staffId)}>
                Save class teacher
              </Button>
              <Button onClick={() => setChoosing(false)}>Cancel</Button>
            </>
          ) : (
            <Button disabled={!online} onClick={() => setChoosing(true)} aria-label={`Choose class teacher of ${name}`}>
              Choose
            </Button>
          )}
          {row.teacher && !choosing && (
            <Button disabled={busy} onClick={() => write.mutate(null)} aria-label={`Clear class teacher of ${name}`}>
              Clear
            </Button>
          )}
        </Stack>
      </TableCell>
    </TableRow>
  );
}
