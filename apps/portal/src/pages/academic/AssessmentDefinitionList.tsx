/**
 * Definitions of one academic period the caller may read (US-02.2), with the change flow and the
 * read-only version history. Periods come from the caller's live assignments; the backend limits
 * the rows to the caller's subject/cohort pairs unless they read the whole school.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import {
  httpStatus,
  type AssessmentPolicyVersion,
  type KeysetPage,
} from './assessment-screen-shared';
import {
  assignmentPairs,
  exactOrNotEntered,
  type AssessmentAssignment,
  type AssessmentDefinitionVersion,
} from './assessment-definition-draft';
import AssessmentDefinitionChangeDialog from './AssessmentDefinitionChangeDialog';
import AssessmentVersionHistory from './AssessmentVersionHistory';

interface Props {
  organizationId: string;
  assignments: AssessmentAssignment[];
  policies: AssessmentPolicyVersion[];
}

export default function AssessmentDefinitionList({ organizationId, assignments, policies }: Props) {
  const queryClient = useQueryClient();
  const periods = assignmentPairs(assignments)
    .flatMap((pair) => pair.periods)
    .filter((period, index, all) => all.findIndex((p) => p.id === period.id) === index);
  const [periodId, setPeriodId] = useState('');
  const [changing, setChanging] = useState<AssessmentDefinitionVersion | null>(null);
  const [history, setHistory] = useState<AssessmentDefinitionVersion | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['assessment-definitions', organizationId, periodId],
    enabled: periodId !== '',
    queryFn: async () => {
      const response = await backendApi.get<KeysetPage<AssessmentDefinitionVersion>>(
        '/academic/assessments',
        { params: { organization_id: organizationId, period_id: periodId, limit: 100 } }
      );
      return response.data;
    },
  });
  const rows = query.data?.items ?? [];
  const reload = () =>
    void queryClient.invalidateQueries({ queryKey: ['assessment-definitions'] });

  return (
    <Stack spacing={2} sx={{ px: 3, pb: 3 }}>
      <Typography variant="h6" component="h2">
        Existing assessments
      </Typography>
      {notice && (
        <Alert severity="success" role="status">
          {notice}
        </Alert>
      )}
      <TextField
        select
        label="Show assessments for period"
        value={periodId}
        onChange={(e) => setPeriodId(e.target.value)}
        sx={{ maxWidth: 360 }}
      >
        {periods.map((period) => (
          <MenuItem key={period.id} value={period.id}>
            {period.name}
          </MenuItem>
        ))}
      </TextField>
      {periodId === '' ? null : query.isPending ? (
        <Skeleton variant="rounded" height={120} aria-label="Loading assessments" />
      ) : query.isError ? (
        httpStatus(query.error) === 403 ? (
          <Alert severity="warning">You do not have permission to view these assessments.</Alert>
        ) : (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => void query.refetch()}>
                Retry
              </Button>
            }
          >
            The assessments could not be loaded.
          </Alert>
        )
      ) : rows.length === 0 ? (
        <Alert severity="info">No assessments are defined for this period yet.</Alert>
      ) : (
        <Table size="small" aria-label="Assessments">
          <TableHead>
            <TableRow>
              <TableCell>Component</TableCell>
              <TableCell>Version</TableCell>
              <TableCell>Maximum</TableCell>
              <TableCell>Weight</TableCell>
              <TableCell>Date</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.definition_id}>
                <TableCell sx={{ overflowWrap: 'anywhere' }}>{row.component_key}</TableCell>
                <TableCell>{row.version}</TableCell>
                <TableCell>
                  {exactOrNotEntered(row.max_score)} {row.unit}
                </TableCell>
                <TableCell>{exactOrNotEntered(row.weight)}</TableCell>
                <TableCell>{row.assessment_date}</TableCell>
                <TableCell>
                  <Stack direction="row" spacing={1}>
                    <Button size="small" onClick={() => setChanging(row)}>
                      Change {row.component_key}
                    </Button>
                    <Button size="small" onClick={() => setHistory(row)}>
                      History of {row.component_key}
                    </Button>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {changing && (
        <AssessmentDefinitionChangeDialog
          definition={changing}
          organizationId={organizationId}
          policies={policies}
          known={rows}
          onClose={() => setChanging(null)}
          onSaved={(message) => {
            setChanging(null);
            setNotice(message);
            reload();
          }}
          onReload={() => {
            setChanging(null);
            reload();
          }}
        />
      )}
      {history && (
        <AssessmentVersionHistory
          definitionId={history.definition_id}
          title={history.component_key}
          onClose={() => setHistory(null)}
        />
      )}
    </Stack>
  );
}
