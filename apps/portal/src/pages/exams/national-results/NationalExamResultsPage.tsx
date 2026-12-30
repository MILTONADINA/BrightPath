/**
 * Feature 55 GR-09: draft national exam results and publish another person's
 * draft. The server decides who may do either; the screen only offers.
 */
import { useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import EditNoteIcon from '@mui/icons-material/EditNote';
import { LoadError } from '@/components/school-record/LoadError';
import { SchoolSelect } from '@/components/school-record/SchoolSelect';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useAuth } from '@/contexts/AuthContext';
import {
  listExamResults,
  publishExamResult,
  type ExamResultVersion,
} from '@/lib/api/national-exam-results';
import { actionFailure } from '@/lib/api/school-record-errors';
import { fetchStudents } from '@/lib/api/students/list';
import { fetchAllSubjectRows } from '@/lib/api/subject-pages';
import { DraftResultForm } from './DraftResultForm';

export default function NationalExamResultsPage() {
  const me = useAuth().user?.id;
  const client = useQueryClient();
  const canDraft = useIsOperationAdmitted('analytics.national_exam_result.draft');
  const [school, setSchool] = useState('');

  const results = useInfiniteQuery({
    queryKey: ['national-exam-results', school],
    queryFn: ({ pageParam }) => listExamResults(school, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: Boolean(school),
  });
  const learners = useQuery({
    queryKey: ['national-exam-results', 'learners'],
    queryFn: () => fetchStudents(),
  });
  const subjects = useQuery({
    queryKey: ['national-exam-results', 'subjects'],
    queryFn: () => fetchAllSubjectRows<{ id: string; name: string }>(),
  });
  const publish = useMutation({
    // The draft id is the intent: publishing the same draft again is a replay.
    mutationFn: (draftId: string) => publishExamResult(school, draftId, draftId),
    onSuccess: () => client.invalidateQueries({ queryKey: ['national-exam-results', school] }),
  });

  const learnerChoices = (learners.data?.students ?? [])
    .filter((student) => student.organization_id === school)
    .map((student) => ({
      id: student.id,
      label: `${student.first_name} ${student.last_name} (${student.admission_number})`,
    }));
  const subjectChoices = (subjects.data ?? []).map((subject) => ({
    id: subject.id,
    label: subject.name,
  }));
  const nameIn = (choices: { id: string; label: string }[], id: string, missing: string) =>
    choices.find((choice) => choice.id === id)?.label ?? missing;
  const rows: ExamResultVersion[] = results.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Box
      sx={{
        maxWidth: 720,
        mx: 'auto',
        p: { xs: 1, sm: 3 },
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
      }}
    >
      <Typography variant="h5" component="h1">
        National exam results
      </Typography>
      <SchoolSelect value={school} onChange={setSchool} />
      {learners.isError && (
        <LoadError error={learners.error} retry={() => void learners.refetch()} />
      )}
      {subjects.isError && (
        <LoadError error={subjects.error} retry={() => void subjects.refetch()} />
      )}
      {school && canDraft && (
        <DraftResultForm
          key={school}
          organizationId={school}
          learners={learnerChoices}
          subjects={subjectChoices}
        />
      )}
      {publish.isError && (
        <Alert severity="error" role="alert">
          {actionFailure(publish.error)}
        </Alert>
      )}
      {results.isError && <LoadError error={results.error} retry={() => void results.refetch()} />}
      {school && results.isLoading && <CircularProgress aria-label="Loading" />}
      {results.isSuccess && rows.length === 0 && (
        <Typography>No results have been entered for this school.</Typography>
      )}
      {rows.map((row) => (
        <Paper key={row.id} variant="outlined" sx={{ p: 2 }}>
          <Typography sx={{ fontWeight: 600 }}>
            {nameIn(learnerChoices, row.content.studentId, 'Learner not in the loaded list')}
          </Typography>
          <Typography>
            {nameIn(subjectChoices, row.content.subjectId, 'Subject not in the loaded list')},{' '}
            {row.content.year}, version {row.version}
          </Typography>
          <Typography>
            {row.content.action === 'WITHDRAW'
              ? 'Withdrawal'
              : `Mean score ${row.content.meanScore ?? 'not given'}, grade ${row.content.grade ?? 'not given'}, points ${row.content.points ?? 'not given'}`}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
            {row.publishedAt ? (
              <CheckCircleIcon aria-hidden="true" />
            ) : (
              <EditNoteIcon aria-hidden="true" />
            )}
            <Typography>{row.publishedAt ? 'Published' : 'Draft'}</Typography>
            {!row.publishedAt && row.draftedBy !== me && (
              <Button
                variant="outlined"
                disabled={publish.isPending}
                onClick={() => publish.mutate(row.id)}
                sx={{ ml: 'auto', minHeight: 48 }}
              >
                Publish
              </Button>
            )}
          </Box>
        </Paper>
      ))}
      {results.hasNextPage && (
        <Button onClick={() => void results.fetchNextPage()} sx={{ minHeight: 48 }}>
          Load more
        </Button>
      )}
    </Box>
  );
}
