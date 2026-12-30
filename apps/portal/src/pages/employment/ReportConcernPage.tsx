/**
 * feature-16 US-16.1 — Report a concern (any staff member).
 *
 * One form that keeps a workplace complaint and a safeguarding report separate.
 * States: loading (submitting), empty (no kind chosen yet), error (plain,
 * non-blaming), denied (operation not admitted / no capability), offline
 * ("Online required; nothing is saved here") and success (status chip only).
 *
 * Idempotency: one intent id per draft. Retrying the same draft reuses it (and
 * the matching Idempotency-Key header) so the server keeps one case; any edit to
 * the draft starts a new intent so a changed draft never collides with an old one.
 */
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import {
  newIntentId,
  submitComplaint,
  submitSafeguardingReport,
  type ComplaintCategory,
  type ConcernStatus,
  type SafeguardingUrgency,
} from './employmentApi';
import { classifyEmploymentError, type EmploymentErrorKind } from './employmentErrors';
import { ConcernForm, type ConcernDraft, type FieldError } from './components/ConcernForm';
import { EMPTY_DRAFT, validateDraft } from './components/ConcernForm.helpers';
import { ConfidentialityNotice, RetaliationNotice } from './components/ConcernNotices';
import {
  DeniedState,
  EmptyState,
  ErrorState,
  ErrorSummary,
  LoadingState,
  OfflineState,
  StatusChip,
} from './components/PageStates';
import { useOnline } from './components/PageStates.helpers';

type Phase =
  | { name: 'editing' }
  | { name: 'submitting' }
  | { name: 'success'; result: ConcernStatus }
  | { name: 'failed'; kind: EmploymentErrorKind };

export default function ReportConcernPage() {
  const online = useOnline();
  const [draft, setDraft] = useState<ConcernDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [phase, setPhase] = useState<Phase>({ name: 'editing' });
  const intentRef = useRef<string>(newIntentId());

  const onDraftChange = (next: ConcernDraft) => {
    setDraft(next);
    intentRef.current = newIntentId();
    if (phase.name === 'failed' && phase.kind !== 'denied') setPhase({ name: 'editing' });
  };

  const submit = async () => {
    const found = validateDraft(draft);
    setErrors(found);
    if (found.length > 0) return;
    if (!online) {
      setPhase({ name: 'failed', kind: 'offline' });
      return;
    }
    setPhase({ name: 'submitting' });
    try {
      const result =
        draft.kind === 'complaint'
          ? await submitComplaint(
              { category: draft.category as ComplaintCategory, allegation_ref: draft.reference.trim() },
              intentRef.current,
            )
          : await submitSafeguardingReport(
              { summary_short: draft.summary.trim(), urgency: draft.urgency as SafeguardingUrgency },
              intentRef.current,
            );
      setPhase({ name: 'success', result });
    } catch (error) {
      setPhase({ name: 'failed', kind: classifyEmploymentError(error).kind });
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submit();
  };

  const startAnother = () => {
    setDraft(EMPTY_DRAFT);
    setErrors([]);
    intentRef.current = newIntentId();
    setPhase({ name: 'editing' });
  };

  if (phase.name === 'failed' && phase.kind === 'denied') {
    return (
      <PageFrame>
        <DeniedState title="Reporting a concern is not available here" />
      </PageFrame>
    );
  }

  if (phase.name === 'success') {
    return (
      <PageFrame>
        <Box role="status" aria-live="polite" sx={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'flex-start' }}>
          <Typography component="h2" variant="h6">
            Your {draft.kind === 'safeguarding' ? 'safeguarding report' : 'complaint'} was received
          </Typography>
          <StatusChip status={phase.result.status} />
          <Typography sx={{ color: 'text.secondary' }}>
            You can follow its status under{' '}
            <Link component={RouterLink} to="/employment/my-concerns">
              My concerns
            </Link>
            .
          </Typography>
          <Button variant="outlined" onClick={startAnother}>
            Report another concern
          </Button>
        </Box>
      </PageFrame>
    );
  }

  const submitting = phase.name === 'submitting';
  return (
    <PageFrame>
      {!online && <OfflineState />}
      <ConfidentialityNotice kind={draft.kind} />
      <RetaliationNotice />
      <Paper component="form" noValidate onSubmit={onSubmit} aria-labelledby="report-concern-title" sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <ErrorSummary errors={errors} />
        {phase.name === 'failed' && <ErrorState kind={phase.kind} onRetry={() => void submit()} />}
        <ConcernForm draft={draft} errors={errors} disabled={submitting} onChange={onDraftChange} />
        {!draft.kind && (
          <EmptyState title="Nothing chosen yet">Choose a complaint or a safeguarding report to continue.</EmptyState>
        )}
        {submitting && <LoadingState label="Sending" />}
        <Box>
          <Button type="submit" variant="contained" disabled={submitting || !online || !draft.kind}>
            Send
          </Button>
        </Box>
      </Paper>
    </PageFrame>
  );
}

function PageFrame({ children }: { children: ReactNode }) {
  return (
    <Box component="main" sx={{ maxWidth: 760, mx: 'auto', p: { xs: 2, md: 3 }, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography id="report-concern-title" component="h1" variant="h4">
        Report a concern
      </Typography>
      {children}
    </Box>
  );
}
