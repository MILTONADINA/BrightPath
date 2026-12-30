/**
 * Feature 96 US-96.1 — roster batch screen (Students area, portal, MUI v7).
 *
 * Enter rows → Validate → Commit → Review outcomes. Every learner keeps an
 * independent outcome (FR-001); the batch is never shown as committed unless
 * every item committed (FR-002); commit is restartable with the same intent
 * (FR-004); corrections append (FR-005); minimum data, no file (FR-006).
 * Online-only: nothing is queued locally.
 */
import { useEffect, useMemo, useState } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Step from '@mui/material/Step';
import StepLabel from '@mui/material/StepLabel';
import Stepper from '@mui/material/Stepper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { soleGrantSchool } from '@/pages/admin/role-grants/grant-access';
import { fetchGrants } from '@/pages/admin/role-grants/grants-api';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { fetchRosterOptions, LEARNER_BATCH_MAX_ITEMS, type LearnerBatchItem } from '@/lib/api/learner-batches';
import { canUseRosterBatch } from './roster-batch-access';
import { classifyLearnerBatchError } from './roster-batch-session';
import { checkRosterRows, cohortsForPeriod, newRosterRow, rosterRowsOverLimit, type RosterDraftRow } from './roster-batch-model';
import { useRosterStep } from './roster-batch-page.helper';
import { useRosterBatchStrings } from './roster-batch.strings';
import { useRosterBatchFlow } from './useRosterBatchFlow';
import { RosterBatchEntryGrid } from './RosterBatchEntryGrid';
import { RosterBatchFindings } from './RosterBatchFindings';
import { RosterBatchOutcomeTable } from './RosterBatchOutcomeTable';
import { RosterBatchStatus } from './RosterBatchStatus';
import { RosterBatchSupersedeDialog } from './RosterBatchSupersedeDialog';
import { RosterBatchCancelDialog } from './RosterBatchCancelDialog';
import { PlaceLearnersSection } from './place-learners/PlaceLearnersSection';
import { SchoolBatchList } from './place-learners/SchoolBatchList';

const targetSx = { minBlockSize: 48 } as const;
const errorCodeOf = (error: unknown) => classifyLearnerBatchError(error).code;

export default function RosterBatchPage() {
  const t = useRosterBatchStrings();
  const { profile, getCurrentOrganizationId } = useAuth();
  const projection = useCapabilityProjection();
  const allowed = canUseRosterBatch(projection);
  const profileSchool = getCurrentOrganizationId();
  const ownGrants = useQuery({
    queryKey: ['grant-own-school', profile?.tenant_id, profile?.id],
    queryFn: () => fetchGrants({ page: 1, limit: 100, principalId: profile?.id ?? '', status: 'active' }),
    enabled: allowed && !profileSchool && !!profile?.id,
    staleTime: 0,
  });
  const organizationId = profileSchool ?? (ownGrants.data ? soleGrantSchool(ownGrants.data.data) : null);
  const online = useOnlineStatus();
  const flow = useRosterBatchFlow(allowed ? organizationId : null, online);
  const [periodId, setPeriodId] = useState('');
  const optionsQuery = useQuery({
    queryKey: ['feature96-roster-options', organizationId, periodId],
    queryFn: () => fetchRosterOptions(organizationId!, periodId || undefined),
    enabled: allowed && !!organizationId,
    placeholderData: (previous, query) => query?.queryKey[1] === organizationId ? previous : undefined,
    staleTime: 60_000,
  });

  const [rows, setRows] = useState<RosterDraftRow[]>([]);
  const [nextDraft, setNextDraft] = useState<RosterDraftRow[]>([]);
  const [notice, setNotice] = useState('');
  const [superseding, setSuperseding] = useState<LearnerBatchItem | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [revision, setRevision] = useState(0);
  const [paste, setPaste] = useState('');
  const leave = useGuardedLeave();
  const markRowsSaved = useUnsavedDraft(rows, flow.phase === 'validating' || flow.phase === 'committing');
  useUnsavedDraft(paste);
  useUnsavedDraft(nextDraft);

  const summary = flow.summary;
  useEffect(() => {
    if (summary?.state === 'committed') markRowsSaved(flow.submittedRows);
  }, [summary, flow.submittedRows, markRowsSaved]);
  useEffect(() => {
    if (summary) setPeriodId(summary.academic_year_id);
    else if (!periodId) {
      const current = optionsQuery.data?.academic_years.find((y) => y.is_current);
      if (current) setPeriodId(current.id);
    }
  }, [periodId, summary, optionsQuery.data]);

  const periodCohorts = useMemo(
    () => (periodId ? cohortsForPeriod(
      (optionsQuery.isPlaceholderData ? [] : optionsQuery.data?.class_sections ?? [])
        .map((section) => ({ ...section, class_name: null })), periodId,
    ) : []),
    [optionsQuery.data, optionsQuery.isPlaceholderData, periodId],
  );
  const findings = useMemo(() => checkRosterRows(rows, periodCohorts), [rows, periodCohorts]);
  const step = useRosterStep(summary?.state, flow.phase);
  const tooMany = rosterRowsOverLimit(rows) > 0;

  if (!allowed || flow.denied) {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Alert severity="error" role="alert">
          <AlertTitle>{t('deniedTitle')}</AlertTitle>
          {t('deniedBody')}
        </Alert>
      </Box>
    );
  }
  if (!organizationId) {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Alert severity="info">{t('noSchool')}</Alert>
      </Box>
    );
  }

  const loading = flow.phase === 'restoring' || optionsQuery.isPending;
  const busy = flow.phase === 'validating' || flow.phase === 'committing';
  const canValidate =
    online && !busy && !!periodId && rows.length > 0 && !tooMany && !findings.some((f) => f.blocking);

  const onRetry = (item: LearnerBatchItem) => {
    const prior = flow.submittedRows[item.item_index];
    setNextDraft((draft) => [
      ...draft,
      newRosterRow({
        learner_number: item.learner_number,
        first_name: item.first_name,
        last_name: item.last_name,
        cohort_id: prior?.cohort_id ?? '',
      }),
    ]);
    setNotice(t('retryAdded', { number: item.learner_number }));
  };

  const startNew = () => {
    setPaste('');
    markRowsSaved([]);
    flow.startNew();
    setRows(nextDraft);
    setNextDraft([]);
    setNotice('');
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxInlineSize: 1400, marginInline: 'auto' }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h4" component="h1" gutterBottom>
            {t('title')}
          </Typography>
          <Typography color="text.secondary">{t('subtitle')}</Typography>
        </Box>
        <Stepper activeStep={step} alternativeLabel sx={{ overflowX: 'auto', pb: 1 }}>
          {(['stepEnter', 'stepValidate', 'stepCommit', 'stepReview'] as const).map((key) => (
            <Step key={key}>
              <StepLabel>{t(key)}</StepLabel>
            </Step>
          ))}
        </Stepper>
        <RosterBatchStatus flow={flow} online={online} t={t} onCancelRequest={() => setConfirmCancel(true)} />
        {optionsQuery.data?.academic_years_truncated && (
          <Alert severity="warning">{t('optionsTruncated')}</Alert>
        )}
        <Alert severity="info">{t('learnerOnlyNotice')}</Alert>
        {notice && (
          <Typography role="status" aria-live="polite" variant="body2">
            {notice}
          </Typography>
        )}
        {loading ? (
          <Stack spacing={1} aria-busy="true">
            <Skeleton variant="rectangular" height={56} />
            <Skeleton variant="rectangular" height={160} />
            <Skeleton variant="rectangular" height={48} />
          </Stack>
        ) : summary ? (
          <Paper variant="outlined" sx={{ p: { xs: 1.5, md: 2 } }}>
            <Stack spacing={2}>
              <RosterBatchOutcomeTable
                summary={summary}
                online={online}
                t={t}
                onRetry={onRetry}
                onSupersede={setSuperseding}
                revision={revision}
              />
              {['committed', 'completed_with_failures'].includes(summary.state) && summary.counts.committed > 0 && (
                <PlaceLearnersSection organizationId={organizationId} onboardingBatchId={summary.batch_id} online={online} />
              )}
              <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                {summary.state === 'validated' && !busy && (
                  <Button variant="contained" onClick={() => void flow.commit()} disabled={!online} sx={targetSx}>
                    {t('commit')}
                  </Button>
                )}
                {!busy && summary.state !== 'processing' && (
                  <Button variant="outlined" onClick={() => { void leave(async () => startNew()); }} sx={targetSx}>
                    {t('startNew')}
                    {nextDraft.length > 0 ? ` (${nextDraft.length})` : ''}
                  </Button>
                )}
              </Stack>
            </Stack>
          </Paper>
        ) : (
          <Paper variant="outlined" sx={{ p: { xs: 1.5, md: 2 } }}>
            <Stack spacing={2}>
              <TextField
                select
                label={t('periodLabel')}
                value={periodId}
                onChange={(e) => { const next = e.target.value; void leave(async () => setPeriodId(next)); }}
                disabled={busy}
                helperText={periodId ? undefined : t('periodRequired')}
                sx={{ maxInlineSize: 360, '& .MuiInputBase-root': targetSx }}
              >
                {(optionsQuery.data?.academic_years ?? []).map((y) => (
                  <MenuItem key={y.id} value={y.id}>
                    {y.name}
                  </MenuItem>
                ))}
              </TextField>
              {optionsQuery.isError && (
                <Alert severity="error" role="alert">
                  {t('errorTitle')}. {errorCodeOf(optionsQuery.error) ? t('errorCode', { code: errorCodeOf(optionsQuery.error) as string }) : null}
                </Alert>
              )}
              <RosterBatchEntryGrid rows={rows} onRowsChange={setRows} cohorts={periodCohorts}
                pasteBuffer={{ value: paste, onChange: setPaste }}
                disabled={busy || !periodId || optionsQuery.isPlaceholderData || optionsQuery.isError} t={t} />
              {rows.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 4 }}>
                  <Typography variant="h6" component="h2">
                    {t('emptyTitle')}
                  </Typography>
                  <Typography color="text.secondary">{t('emptyBody')}</Typography>
                </Box>
              ) : (
                <RosterBatchFindings findings={findings} t={t} title={t('localFindingsTitle')} />
              )}
              <Box>
                <Button
                  variant="contained"
                  onClick={() => void flow.validate(rows, periodId, periodCohorts)}
                  disabled={!canValidate}
                  sx={targetSx}
                >
                  {flow.phase === 'validating' ? t('validating') : t('validate')}
                </Button>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  {t('rowCount', { count: rows.length, max: LEARNER_BATCH_MAX_ITEMS })}
                </Typography>
              </Box>
            </Stack>
          </Paper>
        )}
        {!summary && <SchoolBatchList organizationId={organizationId} online={online} />}
      </Stack>
      {summary && (
        <RosterBatchSupersedeDialog
          batchId={summary.batch_id}
          item={superseding}
          online={online}
          t={t}
          onClose={() => setSuperseding(null)}
          onDone={(item) => {
            setSuperseding(null);
            setNotice(t('supersedeDone', { number: item.learner_number }));
            setRevision((r) => r + 1);
          }}
        />
      )}
      <RosterBatchCancelDialog
        open={confirmCancel}
        t={t}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => {
          setConfirmCancel(false);
          void flow.cancel();
        }}
      />
    </Box>
  );
}
