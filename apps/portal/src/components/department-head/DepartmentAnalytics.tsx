import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import {
  Alert, Box, Button, CircularProgress, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Typography, useTheme,
} from '@mui/material';
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { PageHeader } from '@/components/shared/PageHeader';
import { useAuth } from '@/contexts/AuthContext';
import {
  fetchDepartmentAssessmentCoverage, fetchDepartmentCoursesList, fetchDepartmentForHOD,
} from '@/lib/api/hod';

/** Row cap of the department analytics reads (backend HOD_ANALYTICS_CAP). */
const ROW_CAP = 1000;

interface ReadState {
  isPending: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

/** Loading, refusal and failure stay distinct; children render only after a successful read. */
function Read({ query, what, children }: { query: ReadState; what: string; children: () => ReactNode }) {
  if (query.isError) {
    const status = isAxiosError(query.error) ? query.error.response?.status : undefined;
    if (status === 401 || status === 403) {
      return <Alert severity="warning">You do not have access to {what}.</Alert>;
    }
    return (
      <Alert severity="error" action={<Button color="inherit" onClick={() => void query.refetch()}>Retry {what.replace(/^the /, '')}</Button>}>
        {what.charAt(0).toUpperCase() + what.slice(1)} could not be loaded.
      </Alert>
    );
  }
  if (query.isPending) return <CircularProgress aria-label={`Loading ${what.replace(/^the /, '')}`} />;
  return <>{children()}</>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Paper component="section" variant="outlined" aria-label={title} sx={{ p: 2 }}>
      <Typography variant="h6" component="h2" gutterBottom>{title}</Typography>
      {children}
    </Paper>
  );
}

export function DepartmentAnalytics() {
  const { profile } = useAuth();
  const theme = useTheme();
  // Keys carry the school and the person, so a cached answer never crosses either.
  const scope = ['hod-analytics', profile?.tenant_id, profile?.id];

  const department = useQuery({
    queryKey: [...scope, 'department'],
    queryFn: () => fetchDepartmentForHOD(),
    enabled: !!profile?.id,
    retry: false,
  });
  const departmentId = department.data?.id;
  const coverage = useQuery({
    queryKey: [...scope, 'coverage', departmentId],
    queryFn: () => fetchDepartmentAssessmentCoverage(departmentId ?? ''),
    enabled: !!departmentId,
    retry: false,
  });
  const courses = useQuery({
    queryKey: [...scope, 'courses', departmentId],
    queryFn: () => fetchDepartmentCoursesList(departmentId ?? ''),
    enabled: !!departmentId,
    retry: false,
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Department Analytics" description="Analytics and performance insights" />

      {/* No backend operation computes a mean score: say so, and show no figure. */}
      <Section title="Mean score">
        <Typography>Not available. This is not a measured zero or an empty cohort.</Typography>
      </Section>

      <Read query={department} what="the department">
        {() => !department.data ? <Alert severity="info">No department assigned.</Alert> : (
          <>
            <Typography variant="h5" component="h2">{department.data.name} Department</Typography>

            <Section title="Courses">
              <Read query={courses} what="the course count">
                {() => {
                  const count = courses.data?.length ?? 0;
                  return <Typography variant="h4" component="p">{count >= ROW_CAP ? `At least ${count}` : count}</Typography>;
                }}
              </Read>
            </Section>

            <Section title="Assessment coverage">
              <Read query={coverage} what="assessment coverage">
                {() => {
                  const rows = (coverage.data ?? []).map((item) => ({
                    subject: item.subject_code,
                    planned: item.planned_assessments,
                    completed: item.completed_assessments,
                    percentage: Number(item.coverage_percentage),
                  }));
                  if (!rows.length) return <Alert severity="info">No assessment coverage was returned for this department.</Alert>;
                  return (
                    <>
                      <TableContainer>
                        <Table size="small" aria-label="Assessment coverage by subject">
                          <TableHead>
                            <TableRow>
                              <TableCell>Subject</TableCell>
                              <TableCell align="right">Planned</TableCell>
                              <TableCell align="right">Completed</TableCell>
                              <TableCell align="right">Coverage</TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {rows.map((row) => (
                              <TableRow key={row.subject}>
                                <TableCell>{row.subject}</TableCell>
                                <TableCell align="right">{row.planned}</TableCell>
                                <TableCell align="right">{row.completed}</TableCell>
                                <TableCell align="right">{row.percentage}%</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                      <Box role="img" aria-label="Chart of planned and completed assessments by subject">
                        <ResponsiveContainer width="100%" height={300}>
                          <BarChart data={rows} accessibilityLayer={false}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="subject" />
                            <YAxis allowDecimals={false} />
                            <Tooltip />
                            <Legend />
                            <Bar dataKey="planned" fill={theme.palette.grey[500]} name="Planned" />
                            <Bar dataKey="completed" fill={theme.palette.primary.main} name="Completed" />
                          </BarChart>
                        </ResponsiveContainer>
                      </Box>
                      <Box role="img" aria-label="Chart of assessment coverage percentage by subject">
                        <ResponsiveContainer width="100%" height={300}>
                          <LineChart data={rows} accessibilityLayer={false}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="subject" />
                            <YAxis domain={[0, 100]} />
                            <Tooltip />
                            <Legend />
                            <Line type="monotone" dataKey="percentage" stroke={theme.palette.primary.main} name="Coverage %" />
                          </LineChart>
                        </ResponsiveContainer>
                      </Box>
                    </>
                  );
                }}
              </Read>
            </Section>
          </>
        )}
      </Read>

      <Button component={RouterLink} to="/hod/dashboard" sx={{ alignSelf: 'flex-start' }}>
        Back to department dashboard
      </Button>
    </Box>
  );
}
