/**
 * FR-019: the school's recruitment policy, drafted by one person and published
 * by another. The backend refuses the drafter; the button only says so early.
 */
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { createPolicyDraft, listPolicies, publishPolicy } from '@/lib/api/recruitment';
import { CursorPager } from './components/CursorPager';
import { RecruitmentErrorAlert, RecruitmentPageHeader, RecruitmentStatusGate } from './components/RecruitmentStatus';
import { useCursorStack } from './components/useCursorStack';
import { useRecruitmentAction } from './components/useRecruitmentIntent';

const FIELD_LABELS: ReadonlyArray<readonly [string, string]> = [
  ['full_name', 'Full name'],
  ['contact_email', 'Contact email'],
  ['contact_phone', 'Contact phone'],
  ['employment_history', 'Employment history'],
  ['qualifications', 'Qualifications'],
  ['availability', 'Availability'],
];

export default function RecruitmentPolicy() {
  const { user, getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const queryClient = useQueryClient();
  const pages = useCursorStack();
  const [reference, setReference] = useState('');
  const [fields, setFields] = useState<string[]>([]);
  const action = useRecruitmentAction(() => queryClient.invalidateQueries({ queryKey: ['recruitment'] }));

  const list = useQuery({
    queryKey: ['recruitment', 'policies', organizationId, pages.after ?? null],
    queryFn: () => listPolicies({ organization_id: organizationId ?? undefined, after: pages.after, limit: 25 }),
  });
  const rows = list.data?.data ?? [];

  const save = async () => {
    if (!organizationId) return;
    const input = { organization_id: organizationId, policy_reference: reference.trim(), required_application_fields: fields };
    const result = await action.run(`policy:${JSON.stringify(input)}`, (intent) => createPolicyDraft(input, intent));
    if (result) {
      setReference('');
      setFields([]);
    }
  };

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <RecruitmentPageHeader
        title="Recruitment policy"
        description="One person drafts the school's policy and another publishes it. No field or period is assumed."
      />
      {action.error !== null && <RecruitmentErrorAlert error={action.error} />}
      <Paper sx={{ p: 2, display: 'grid', gap: 2 }} aria-label="Policy draft">
        <Typography component="h2" variant="h6">New draft</Typography>
        <TextField label="Approved policy reference" value={reference} onChange={(event) => setReference(event.target.value)} />
        <FormGroup aria-label="Minimum application fields" row>
          {FIELD_LABELS.map(([key, label]) => (
            <FormControlLabel
              key={key}
              label={label}
              control={(
                <Checkbox
                  checked={fields.includes(key)}
                  onChange={(event) => setFields((prev) => (event.target.checked ? [...prev, key] : prev.filter((f) => f !== key)))}
                />
              )}
            />
          ))}
        </FormGroup>
        {!organizationId && <Typography>A school must be selected before a policy can be drafted.</Typography>}
        <Button
          variant="contained"
          sx={{ minHeight: 48, justifySelf: 'start' }}
          disabled={!organizationId || reference.trim() === '' || action.busy !== null}
          onClick={() => { void save(); }}
        >
          Save policy draft
        </Button>
      </Paper>

      <RecruitmentStatusGate
        loading={list.isLoading}
        error={list.error}
        empty={rows.length === 0}
        emptyText="No policy versions yet."
        onRetry={() => { void list.refetch(); }}
      >
        <List aria-label="Policy versions">
          {rows.map((row) => {
            const own = row.created_by_user_id === user?.id;
            return (
              <ListItem key={row.id} sx={{ gap: 2, flexWrap: 'wrap' }}>
                <Typography>
                  {row.policy_reference} (v{row.version_no}, {row.status}). Required: {row.required_application_fields.join(', ') || 'none chosen'}
                </Typography>
                {row.status === 'draft' && (
                  <Button
                    variant="outlined"
                    sx={{ minHeight: 48 }}
                    aria-label={`Publish ${row.policy_reference}`}
                    disabled={own || action.busy !== null}
                    onClick={() => { void action.run(`publish-policy:${row.id}`, (intent) => publishPolicy(row.id, intent)); }}
                  >
                    Publish
                  </Button>
                )}
                {row.status === 'draft' && own && (
                  <Typography variant="body2">Another person publishes the policy you drafted.</Typography>
                )}
              </ListItem>
            );
          })}
        </List>
        <CursorPager
          pageNumber={pages.pageNumber}
          hasMore={Boolean(list.data?.meta?.hasMore)}
          onPrevious={pages.previous}
          onNext={() => pages.next(list.data?.meta?.nextCursor ?? null)}
        />
      </RecruitmentStatusGate>
    </Box>
  );
}
