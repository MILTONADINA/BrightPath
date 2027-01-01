/**
 * J066 (feature 01 FR-026): mean per subject and class for the head of a
 * department. The server decides who heads it and which groups are shown.
 */
import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/shared/PageHeader';
import { useAuth } from '@/contexts/AuthContext';
import {
  fetchDepartmentMeans,
  fetchHeadedDepartments,
} from '@/lib/api/hod/department-means';

const LoadFailed = ({ retry }: { retry: () => void }) => (
  <Alert severity="error" action={<Button onClick={retry}>Try again</Button>}>
    Could not load. Try again.
  </Alert>
);

function MeanTable({ departmentId }: { departmentId: string }) {
  // The cursors walked so far; the last one names the page shown.
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors[cursors.length - 1];
  const means = useQuery({
    queryKey: ['department-means', departmentId, cursor],
    queryFn: () => fetchDepartmentMeans(departmentId, cursor),
    retry: false,
  });
  if (means.isError) return <LoadFailed retry={() => void means.refetch()} />;
  if (!means.data) return <CircularProgress aria-label="Loading mean scores" />;
  const next = means.data.next_cursor;
  return (
    <Box>
      {means.data.items.length === 0 ? (
        <Typography>
          No subject and class has published grades for five or more learners.
        </Typography>
      ) : (
        <TableContainer>
          <Table aria-label="Mean score by subject and class">
            <TableHead>
              <TableRow>
                <TableCell>Subject</TableCell>
                <TableCell>Class</TableCell>
                <TableCell align="right">Learners</TableCell>
                <TableCell align="right">Mean</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {means.data.items.map((row) => (
                <TableRow key={`${row.subject_id}:${row.class_id}`}>
                  <TableCell>{row.subject_name}</TableCell>
                  <TableCell>{row.class_name}</TableCell>
                  <TableCell align="right">{row.learner_count}</TableCell>
                  <TableCell align="right">
                    {row.mean_status === 'CALCULATED'
                      ? `${row.mean_score} of ${row.max_value}`
                      : 'No mean: different maximum marks'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <Button
        disabled={cursors.length === 0}
        onClick={() => setCursors(cursors.slice(0, -1))}
      >
        Previous page
      </Button>
      <Button disabled={!next} onClick={() => next && setCursors([...cursors, next])}>
        Next page
      </Button>
    </Box>
  );
}

function SchoolMeans({ school }: { school: string }) {
  const [chosen, setChosen] = useState('');
  const headed = useQuery({
    queryKey: ['headed-departments', school],
    queryFn: fetchHeadedDepartments,
    retry: false,
  });
  if (headed.isError) return <LoadFailed retry={() => void headed.refetch()} />;
  if (!headed.data) return <CircularProgress aria-label="Loading departments" />;
  const departments = headed.data.items;
  if (departments.length === 0)
    return <Alert severity="info">You do not head a department at this school.</Alert>;
  const departmentId = chosen || departments[0].id;
  return (
    <>
      <TextField
        select
        label="Department"
        value={departmentId}
        onChange={(event) => setChosen(event.target.value)}
        sx={{ maxWidth: 360 }}
      >
        {departments.map((department) => (
          <MenuItem key={department.id} value={department.id}>
            {department.name}
          </MenuItem>
        ))}
      </TextField>
      <MeanTable key={departmentId} departmentId={departmentId} />
    </>
  );
}

export default function MeanScoresDashboard() {
  const { profile } = useAuth();
  const school = profile?.organization_id ?? 'none';
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Department Mean Scores"
        description="Published grades only. Groups below five learners are not shown."
      />
      {/* Keyed by school, so no list of another school is ever shown. */}
      <SchoolMeans key={school} school={school} />
    </Box>
  );
}
