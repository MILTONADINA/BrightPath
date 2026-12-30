/**
 * Exam eligibility (feature 87, US-87.8).
 *
 * Versioned policy view, restriction notices and appeal state per exam
 * registration. Eligibility rests only on explicit decisions: no implicit
 * debt bar and no 75 percent attendance threshold exist in this flow.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  evaluateEligibility,
  listExamRegistrations,
  restrictionStatusLabel,
  ruleRefLabel,
  toScheduleApiError,
} from '@/lib/api/tertiary-exams-schedule';
import { EmptyMessage, ErrorPanel, LoadingRows, OnlineOnlyNotice, StatusChip } from './shared/ScheduleStates';
import { PeriodSelect } from './shared/PeriodSelect';
import { usePagedRows } from './shared/usePagedRows';
import { EligibilityPolicyForm } from './EligibilityPolicyForm';
import { AppealRestrictionForm, RecordRestrictionForm } from './RestrictionForms';
import { shortId } from './timetable-format';

const KEY = 'tertiary-exams-schedule';

export default function EligibilityPage() {
  const [periodId, setPeriodId] = useState('');
  const [registrationId, setRegistrationId] = useState('');
  const registrations = useQuery({
    queryKey: [KEY, 'registrations', periodId],
    queryFn: () => listExamRegistrations(periodId),
    enabled: Boolean(periodId),
  });
  const eligibilityKey = [KEY, 'eligibility', registrationId] as const;
  const eligibility = useQuery({
    queryKey: eligibilityKey,
    queryFn: () => evaluateEligibility(registrationId),
    enabled: Boolean(registrationId),
    retry: false,
  });
  const { visible, pager } = usePagedRows(registrations.data);

  const policyMissing =
    eligibility.error &&
    toScheduleApiError(eligibility.error).kind === 'conflict' &&
    /POLICY_MISSING/.test(toScheduleApiError(eligibility.error).message);
  const currentVersion = eligibility.data ? eligibility.data.policy_version : policyMissing ? 0 : null;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Exam eligibility"
        description="Review the versioned eligibility policy, restriction notices and appeals for exam registrations."
      />
      <OnlineOnlyNotice />
      <PeriodSelect
        value={periodId}
        onChange={(id) => {
          setPeriodId(id);
          setRegistrationId('');
        }}
      />

      {!periodId ? (
        <EmptyMessage>Choose an exam period to see its registrations.</EmptyMessage>
      ) : registrations.isLoading ? (
        <LoadingRows label="Loading registrations" />
      ) : registrations.error ? (
        <ErrorPanel error={registrations.error} context="registration list" onRetry={() => { void registrations.refetch(); }} />
      ) : (registrations.data ?? []).length === 0 ? (
        <EmptyMessage>No exam registrations in this period.</EmptyMessage>
      ) : (
        <Paper variant="outlined" sx={{ p: 1 }}>
          <Stack spacing={0.5} role="list" aria-label="Exam registrations">
            {visible.map((r) => (
              <Stack key={r.id} direction="row" spacing={1} alignItems="center" role="listitem">
                <Typography sx={{ flex: 1 }}>
                  Registration {shortId(r.id)} {r.status ? `(${r.status})` : ''}
                </Typography>
                <Button size="small" aria-pressed={registrationId === r.id} onClick={() => setRegistrationId(r.id)}>
                  Review eligibility
                </Button>
              </Stack>
            ))}
          </Stack>
          {pager}
        </Paper>
      )}

      {registrationId ? (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Typography variant="h6" component="h2" gutterBottom>
            Registration {shortId(registrationId)}
          </Typography>
          {eligibility.isLoading ? (
            <LoadingRows rows={2} label="Evaluating eligibility" />
          ) : policyMissing ? (
            <Typography>
              No eligibility policy has been recorded. Nothing restricts this
              registration until a policy version exists.
            </Typography>
          ) : eligibility.error ? (
            <ErrorPanel error={eligibility.error} context="eligibility" onRetry={() => { void eligibility.refetch(); }} />
          ) : eligibility.data ? (
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1} alignItems="center">
                <StatusChip
                  label={eligibility.data.eligibility === 'eligible' ? 'Eligible' : 'Restricted'}
                  tone={eligibility.data.eligibility === 'eligible' ? 'ok' : 'warning'}
                />
                <Typography variant="body2">Policy version {eligibility.data.policy_version}</Typography>
              </Stack>
              <Typography variant="body2">
                Decisions the policy uses:{' '}
                {eligibility.data.referenced_decisions.length === 0
                  ? 'none'
                  : eligibility.data.referenced_decisions.map(ruleRefLabel).join(', ')}
              </Typography>
              {eligibility.data.restrictions.length === 0 ? (
                <Typography variant="body2" color="text.secondary">No restriction applies.</Typography>
              ) : (
                eligibility.data.restrictions.map((r) => (
                  <Paper key={r.id} variant="outlined" sx={{ p: 1.5 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <StatusChip
                        label={restrictionStatusLabel(r.restriction_status)}
                        tone={r.restriction_status === 'under_appeal' ? 'pending' : 'warning'}
                      />
                      <Typography variant="caption">Scope: exam sitting only</Typography>
                    </Stack>
                    <Typography sx={{ mt: 1 }}>Notice: {r.notice_text}</Typography>
                    {r.restriction_status === 'in_effect' ? (
                      <AppealRestrictionForm restrictionId={r.id} invalidateKey={eligibilityKey} />
                    ) : (
                      <Typography variant="body2" sx={{ mt: 1 }}>An appeal is under review.</Typography>
                    )}
                  </Paper>
                ))
              )}
              <RecordRestrictionForm registrationId={registrationId} invalidateKey={eligibilityKey} />
            </Stack>
          ) : null}
        </Paper>
      ) : null}

      <EligibilityPolicyForm currentVersion={currentVersion} invalidateKey={eligibilityKey} />
    </Box>
  );
}
