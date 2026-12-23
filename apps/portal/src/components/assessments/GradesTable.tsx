/**
 * FR-019 — the portal grade list: the current published grades of one chosen
 * assessment, read page by page from the published projection. The server
 * decides who may read it; a refused or failed read is never shown as "none".
 */
import { useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import MenuItem from '@mui/material/MenuItem';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import { fetchAssessments, fetchEffectiveGradeScale, type GradeScaleItem } from '@/lib/api/grades';
import {
  listPublishedGrades,
  toAcademicPublicationError,
  type PublishedGradeRow,
} from '@/lib/api/academic-publication/grade-publication';
import { letterFromScale } from '@/lib/grades/letter-from-scale';
import { formatGradeValue } from '@/components/grades/lifecycle-publication/LifecycleAlerts.helpers';
import { PUBLISHED_PAGE_SIZE } from '@/components/grades/lifecycle-publication/PublishedGradesTable';
import { publishedGradesKey } from '@/components/grades/lifecycle-publication/PublishedGradesTable.helpers';

const NOT_IN_RELEASE_CODES = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
]);

function ReadFailure({ error, retry }: { error: unknown; retry: () => void }) {
  const { code } = toAcademicPublicationError(error);
  if (code && NOT_IN_RELEASE_CODES.has(code)) {
    return <Alert severity="info" role="alert">This is not available in your school&apos;s release.</Alert>;
  }
  return (
    <Alert
      severity="error"
      role="alert"
      action={<Button color="inherit" onClick={retry} sx={{ minHeight: 48 }}>Retry</Button>}
    >
      Could not load. Try again.
    </Alert>
  );
}

const Status = ({ children }: { children: string }) => (
  <Alert severity="info" role="status">{children}</Alert>
);

/**
 * A read with no answer yet is never "none". One that is paused (offline) is
 * not loading either, so it reads as not loaded; it resumes by itself.
 */
function Unanswered({ paused, label, retry }: { paused: boolean; label: string; retry: () => void }) {
  return paused ? <ReadFailure error={null} retry={retry} /> : <Status>{label}</Status>;
}

/** The school's own band for a mark, else the percentage (INV-CONTRACT-006). */
function band(row: PublishedGradeRow, bands: GradeScaleItem[] | undefined) {
  const max = Number(row.max_value);
  if (row.value === null || !(max > 0)) return '—';
  const percentage = (Number(row.value) / max) * 100;
  const letter = letterFromScale(percentage, bands);
  return letter ? <Chip size="small" variant="outlined" label={letter} /> : `${percentage.toFixed(0)}%`;
}

function PublishedRows({ assessmentId }: { assessmentId: string }) {
  const query = useInfiniteQuery({
    queryKey: publishedGradesKey(assessmentId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      listPublishedGrades({ assessmentId, cursor: pageParam, limit: PUBLISHED_PAGE_SIZE }),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
  const { data: bands } = useQuery({
    queryKey: ['effective-grade-scale'],
    queryFn: fetchEffectiveGradeScale,
    staleTime: 10 * 60 * 1000,
  });

  if (query.isPending) {
    return <Unanswered paused={query.isPaused} label="Loading grades..." retry={() => void query.refetch()} />;
  }
  // A failed next page keeps what was read; any other failure shows no row.
  if (query.isError && !query.isFetchNextPageError) {
    return <ReadFailure error={query.error} retry={() => void query.refetch()} />;
  }

  const rows = query.data?.pages.flatMap((p) => p.items) ?? [];
  if (rows.length === 0 && !query.hasNextPage) {
    return <Status>No grade on this assessment is currently published.</Status>;
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 2 }}>
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflowX: 'auto' }}>
        <Table aria-label="Grades list">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Learner</TableCell>
              <TableCell scope="col">Version</TableCell>
              <TableCell scope="col">Score</TableCell>
              <TableCell scope="col">Grade</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.learner_id}>
                <TableCell>{row.learner_id}</TableCell>
                <TableCell>v{row.version}</TableCell>
                <TableCell>{formatGradeValue(row.value, row.max_value)}</TableCell>
                <TableCell>{band(row, bands)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
      {query.isFetchNextPageError ? (
        <ReadFailure error={query.error} retry={() => void query.fetchNextPage()} />
      ) : (
        query.hasNextPage && (
          <Button
            variant="outlined"
            onClick={() => void query.fetchNextPage()}
            disabled={query.isFetchingNextPage}
            sx={{ alignSelf: 'flex-start', minHeight: 48 }}
          >
            Load more
          </Button>
        )
      )}
    </Box>
  );
}

export default function GradesTable({ searchQuery }: { searchQuery: string }) {
  const [assessmentId, setAssessmentId] = useState('');
  const assessments = useQuery({
    queryKey: ['assessments', 'grade-list'],
    queryFn: () => fetchAssessments(),
  });

  if (assessments.isPending) {
    return (
      <Unanswered
        paused={assessments.isPaused}
        label="Loading assessments..."
        retry={() => void assessments.refetch()}
      />
    );
  }
  if (assessments.isError) {
    return <ReadFailure error={assessments.error} retry={() => void assessments.refetch()} />;
  }
  const all = assessments.data;
  if (all.length === 0) return <Status>No assessments yet.</Status>;

  // The search narrows the choice of assessment; it never filters a part-read page.
  const term = searchQuery.trim().toLowerCase();
  const choices = all.filter((a) => a.id === assessmentId || a.name.toLowerCase().includes(term));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <TextField
        select
        label="Assessment"
        value={assessmentId}
        onChange={(e) => setAssessmentId(e.target.value)}
        helperText={choices.length === 0 ? 'No assessment matches the search.' : undefined}
        sx={{ maxWidth: 480 }}
      >
        {choices.map((a) => (
          <MenuItem key={a.id} value={a.id} sx={{ minHeight: 48 }}>{a.name}</MenuItem>
        ))}
      </TextField>
      {assessmentId ? (
        <PublishedRows key={assessmentId} assessmentId={assessmentId} />
      ) : (
        <Status>Choose an assessment to see its published grades.</Status>
      )}
    </Box>
  );
}
