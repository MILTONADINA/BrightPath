import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormLabel from '@mui/material/FormLabel';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { createPolicyDraft, listPolicies, publishPolicy } from '@/lib/api/recruitment';
import { APPLICATION_FIELDS } from './application-fields';
import { CursorPager } from './CursorPager';
import { RecruitmentErrorAlert, RecruitmentPageHeader, RecruitmentStatusGate } from './RecruitmentStatus';
import { useCursorStack } from './useCursorStack';
import { useRecruitmentAction, type RecruitmentIntents } from './useRecruitmentIntent';

interface Props {
  organizationId: string | null;
  /** Held above the school switch, so an unanswered publication keeps its intent. */
  intents: RecruitmentIntents;
}

export function PolicyVersions({ organizationId, intents }: Props) {
  const queryClient = useQueryClient();
  const pages = useCursorStack();
  const [reference, setReference] = useState('');
  const [fields, setFields] = useState<string[]>([]);
  const action = useRecruitmentAction(
    () => queryClient.invalidateQueries({ queryKey: ['recruitment', 'policies'] }),
    intents,
  );
  const list = useQuery({
    queryKey: ['recruitment', 'policies', organizationId, pages.after ?? null],
    queryFn: () => listPolicies({ organization_id: organizationId as string, after: pages.after, limit: 25 }),
    enabled: organizationId !== null,
  });
  const rows = list.data?.data ?? [];

  const save = async () => {
    if (!organizationId) return;
    const input = {
      organization_id: organizationId,
      policy_reference: reference.trim(),
      required_application_fields: [...fields].sort(),
    };
    // One intent per content and school, so an undone edit replays, not doubles.
    const done = await action.run(`policy:${JSON.stringify(input)}`, (intent) => createPolicyDraft(input, intent));
    if (done) {
      setReference('');
      setFields([]);
    }
  };

  if (!organizationId) {
    return <Box sx={{ p: 3 }}><Typography>Select a school to work on its recruitment policy.</Typography></Box>;
  }
  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <RecruitmentPageHeader
        title="Recruitment policy"
        description="Draft the policy, then a second person publishes it. A published version does not change."
      />
      {action.error !== null && <RecruitmentErrorAlert error={action.error} />}
      <Paper
        component="form"
        aria-label="New policy draft"
        sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}
        onSubmit={(event: React.FormEvent) => { event.preventDefault(); void save(); }}
      >
        <TextField label="Policy reference" value={reference} onChange={(event) => setReference(event.target.value)} />
        <FormLabel component="legend">Fields every application must carry</FormLabel>
        <FormGroup row>
          {APPLICATION_FIELDS.map(({ key, label }) => (
            <FormControlLabel
              key={key}
              label={label}
              control={(
                <Checkbox
                  checked={fields.includes(key)}
                  onChange={(_, on) => setFields((prev) => (on ? [...prev, key] : prev.filter((k) => k !== key)))}
                />
              )}
            />
          ))}
        </FormGroup>
        <Box>
          <Button type="submit" variant="contained" disabled={!reference.trim() || action.busy !== null}>
            Save policy draft
          </Button>
        </Box>
      </Paper>
      <RecruitmentStatusGate
        loading={list.isLoading}
        error={list.error}
        empty={rows.length === 0}
        emptyText="No policy versions yet."
        onRetry={() => { void list.refetch(); }}
      >
        <Table size="small" aria-label="Policy versions">
          <TableHead>
            <TableRow>
              <TableCell>Reference</TableCell>
              <TableCell>Version</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Required fields</TableCell>
              <TableCell>Act</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow key={row.id}>
                <TableCell>{row.policy_reference}</TableCell>
                <TableCell>v{row.version_no}</TableCell>
                <TableCell>{row.status}</TableCell>
                <TableCell>{row.required_application_fields.join(', ')}</TableCell>
                <TableCell>
                  {row.status === 'draft' && index === 0 && pages.pageNumber === 1 && (
                    <Button
                      size="small"
                      disabled={action.busy !== null}
                      onClick={() => { void action.run(`publish:${organizationId}:${row.id}`, (intent) => publishPolicy(row.id, intent)); }}
                    >
                      Publish version {row.version_no}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <CursorPager
          pageNumber={pages.pageNumber}
          hasMore={Boolean(list.data?.meta.hasMore)}
          onPrevious={pages.previous}
          onNext={() => pages.next(list.data?.meta.nextCursor ?? null)}
        />
      </RecruitmentStatusGate>
    </Box>
  );
}
