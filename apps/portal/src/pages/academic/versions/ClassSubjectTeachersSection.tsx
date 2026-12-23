/**
 * Feature 31 FR-047 (BP-ACADEMIC-ASSIGNMENT-001): who teaches each class
 * subject, chosen from three lists. This is the record the teacher journeys
 * read. There is no removal: choosing again replaces the teacher. Online-only.
 */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { academicFailure } from '@/lib/api/academic-versions';
import {
  fetchAssignableSections,
  fetchAssignableSubjects,
  fetchAssignableTeachers,
  fetchClassSubjectTeachers,
  type AssignableSection,
} from '@/lib/api/class-subject-teachers';
import { assignTeacherToSubject } from '@/lib/api/timetable/teachers';
import { AcademicEmpty, AcademicFailureNotice, AcademicLoading } from './AcademicVersionStates';
import { useOnline } from './academic-version-helpers';

const ASSIGNED = ['assign-teacher', 'assignments'];

const classLabel = (section: AssignableSection) =>
  [section.className, section.sectionName].filter(Boolean).join(' ');

interface Choice {
  value: string;
  label: string;
}

function ChoiceField(props: {
  label: string;
  value: string;
  choices: Choice[] | undefined;
  none: string;
  onChoose: (value: string) => void;
}) {
  const { label, value, choices, none, onChoose } = props;
  return (
    <TextField
      select
      label={label}
      value={value}
      disabled={!choices?.length}
      helperText={choices?.length === 0 ? none : undefined}
      onChange={(event) => onChoose(event.target.value)}
    >
      {[...(choices ?? [])]
        .sort((a, b) => a.label.localeCompare(b.label))
        .map((choice) => (
          <MenuItem key={choice.value} value={choice.value}>
            {choice.label}
          </MenuItem>
        ))}
    </TextField>
  );
}

export default function ClassSubjectTeachersSection() {
  const online = useOnline();
  const queryClient = useQueryClient();
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [userId, setUserId] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const read = { enabled: online, retry: false } as const;
  const sections = useQuery({
    ...read,
    queryKey: ['assign-teacher', 'class-sections'],
    queryFn: fetchAssignableSections,
  });
  const subjects = useQuery({
    ...read,
    queryKey: ['assign-teacher', 'subjects'],
    queryFn: fetchAssignableSubjects,
  });
  const assigned = useQuery({ ...read, queryKey: ASSIGNED, queryFn: fetchClassSubjectTeachers });
  const teachers = useQuery({
    queryKey: ['assign-teacher', 'teachers', classId],
    queryFn: () => fetchAssignableTeachers(classId),
    enabled: online && classId !== '',
    retry: false,
  });

  const assign = useMutation({
    mutationFn: (choice: { userId: string; subjectId: string; classId: string; done: string }) =>
      assignTeacherToSubject(choice.userId, choice.subjectId, choice.classId),
    onSuccess: (_result, choice) => {
      setMessage(choice.done);
      void queryClient.invalidateQueries({ queryKey: ASSIGNED });
    },
  });

  const chosen = (set: (value: string) => void) => (value: string) => {
    set(value);
    setMessage(null);
    assign.reset();
  };

  const sectionChoices = sections.data?.map((s) => ({ value: s.classId, label: classLabel(s) }));
  const subjectChoices = subjects.data?.map((s) => ({
    value: s.subjectId,
    label: `${s.name} (${s.code})`,
  }));
  const teacherChoices = teachers.data?.map((t) => ({ value: t.userId, label: t.displayName }));
  const replaced = assigned.data?.find((a) => a.classId === classId && a.subjectId === subjectId);
  const loadError = sections.error ?? subjects.error ?? assigned.error ?? teachers.error;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const teacher = teachers.data?.find((t) => t.userId === userId);
    const subject = subjects.data?.find((s) => s.subjectId === subjectId);
    const section = sections.data?.find((s) => s.classId === classId);
    if (!teacher || !subject || !section) return;
    setMessage(null);
    const done = `${teacher.displayName} now teaches ${subject.name} in ${classLabel(section)}.`;
    assign.mutate({ userId, subjectId, classId, done });
  };

  return (
    <Box component="section" aria-labelledby="class-subject-teachers-title" sx={{ mt: 4 }}>
      <Typography id="class-subject-teachers-title" component="h2" variant="h6" gutterBottom>
        Class subject teachers
      </Typography>
      {loadError && (
        // role="status": the page above already raises its own refusal as an alert.
        <Alert severity="info" role="status" sx={{ mb: 2 }}>
          The class subject teachers could not be read. {academicFailure(loadError).message}
        </Alert>
      )}
      {assigned.isLoading && <AcademicLoading label="Loading class subject teachers" />}
      {assigned.data?.length === 0 && (
        <AcademicEmpty>No class subject has a teacher yet.</AcademicEmpty>
      )}
      {!!assigned.data?.length && (
        <Table aria-label="Teachers by class subject" size="small" sx={{ mb: 3 }}>
          <TableHead>
            <TableRow>
              <TableCell scope="col">Class</TableCell>
              <TableCell scope="col">Subject</TableCell>
              <TableCell scope="col">Teacher</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {[...assigned.data]
              .sort(
                (a, b) =>
                  classLabel(a).localeCompare(classLabel(b)) ||
                  a.subjectName.localeCompare(b.subjectName),
              )
              .map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{classLabel(row)}</TableCell>
                  <TableCell>{row.subjectName}</TableCell>
                  <TableCell>{row.displayName}</TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      )}
      <Box component="form" noValidate onSubmit={submit} aria-label="Assign a subject teacher">
        <Stack spacing={2} sx={{ maxWidth: 560 }}>
          <ChoiceField
            label="Class"
            value={classId}
            choices={sectionChoices}
            none="No class of the current year."
            onChoose={chosen((value) => {
              setClassId(value);
              setUserId('');
            })}
          />
          <ChoiceField
            label="Subject"
            value={subjectId}
            choices={subjectChoices}
            none="No subject yet."
            onChoose={chosen(setSubjectId)}
          />
          <ChoiceField
            label="Teacher"
            value={userId}
            choices={teacherChoices}
            none="No staff at this school yet."
            onChoose={chosen(setUserId)}
          />
          {replaced && (
            <Typography variant="body2" role="status">
              Assigning replaces {replaced.displayName}.
            </Typography>
          )}
          {message && (
            <Alert severity="success" role="status">
              {message}
            </Alert>
          )}
          {assign.isError && <AcademicFailureNotice failure={academicFailure(assign.error)} />}
          <Button
            type="submit"
            variant="contained"
            disabled={!online || !classId || !subjectId || !userId || assign.isPending}
          >
            {assign.isPending ? 'Saving…' : 'Assign teacher'}
          </Button>
        </Stack>
      </Box>
    </Box>
  );
}
