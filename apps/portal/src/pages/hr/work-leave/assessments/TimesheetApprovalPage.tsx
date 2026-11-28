/**
 * Feature 43 Timesheet approval (FR-010 / US-43.6). Route: /hr/work-leave/timesheets.
 *
 * A timesheet is approved only by an explicit human action. Preparing derives
 * entries from observations and leave and always lands as PREPARED; no effect,
 * timer or response handler here calls approve. Disputed, unresolved and
 * leave-overlap entries must each be ticked as reviewed; approval or
 * correction creates a new version; a stale version (WORK_LEAVE.VERSION.STALE)
 * shows a refresh prompt. Self-approval and conflicted approvers are refused
 * by the server and the denial is shown as-is (by code).
 */
import { useMemo, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  approveTimesheet,
  correctTimesheet,
  entryNeedsReview,
  newWorkLeaveIntentId,
  prepareTimesheet,
  type WorkLeaveCorrectionEntryInput,
  type WorkLeavePrepareTimesheetInput,
  type WorkLeaveTimesheetEntry,
} from '@/lib/api/work-leave/timesheets';
import TimesheetEntriesTable from './TimesheetEntriesTable';
import TimesheetCorrectionDialog from './TimesheetCorrectionDialog';
import { classifyWorkLeaveError, isDeniedKind, type WorkLeaveError } from './workLeaveErrors';
import { DeniedState, InlineError, OfflineBanner, RefreshAction } from './WorkLeaveStatus';
import { useOnlineStatus } from './WorkLeaveStatus.helpers';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY_MS = 86_400_000;

type Busy = 'prepare' | 'refresh' | 'approve' | 'correct' | null;

interface SheetState {
  id: string;
  currentVersion: number;
  /** null when the backend did not return the entries of the current version. */
  entries: WorkLeaveTimesheetEntry[] | null;
}

function periodValid(start: string, end: string): boolean {
  if (!start || !end) return false;
  const span = (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY_MS;
  return Number.isFinite(span) && span >= 0 && span <= 30;
}

export default function TimesheetApprovalPage() {
  const online = useOnlineStatus();
  const [staffId, setStaffId] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [prepared, setPrepared] = useState<{ input: WorkLeavePrepareTimesheetInput; intent: string } | null>(null);
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [reviewed, setReviewed] = useState<Set<string>>(new Set());
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<WorkLeaveError | null>(null);
  const [denied, setDenied] = useState<WorkLeaveError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [correcting, setCorrecting] = useState(false);
  // A decision intent survives only a no-response failure, so a retry replays.
  const [decisionIntent, setDecisionIntent] = useState<{ kind: 'approve' | 'correct'; id: string } | null>(null);

  const formValid = UUID.test(staffId.trim()) && periodValid(periodStart, periodEnd);
  const pendingReview = useMemo(() => (sheet?.entries ?? []).filter(entryNeedsReview), [sheet]);
  const unidentifiable = pendingReview.some((e) => !e.id);
  const allReviewed = pendingReview.every((e) => e.id && reviewed.has(e.id));
  const canDecide = online && !!sheet && sheet.entries !== null && busy === null;
  const canApprove = canDecide && !unidentifiable && allReviewed;

  const fail = (err: unknown, keepIntent: boolean) => {
    const classified = classifyWorkLeaveError(err);
    if (isDeniedKind(classified.kind)) setDenied(classified);
    else setError(classified);
    if (!(keepIntent && classified.kind === 'offline')) setDecisionIntent(null);
  };

  const prepare = async (event: FormEvent) => {
    event.preventDefault();
    if (!formValid || busy) return;
    const input = { staff_id: staffId.trim(), period_start: periodStart, period_end: periodEnd };
    const same = prepared && JSON.stringify(prepared.input) === JSON.stringify(input);
    const intent = same && prepared ? prepared.intent : newWorkLeaveIntentId();
    setBusy('prepare');
    setError(null);
    setNotice(null);
    try {
      const result = await prepareTimesheet(input, intent);
      setPrepared({ input, intent });
      setSheet({ id: result.id, currentVersion: result.current_version, entries: result.entries ?? null });
      setReviewed(new Set());
      setReason('');
    } catch (err) {
      setPrepared(classifyWorkLeaveError(err).kind === 'offline' ? { input, intent } : null);
      fail(err, false);
    } finally {
      setBusy(null);
    }
  };

  /** Replays the original prepare intent: answers the timesheet's current version. */
  const refresh = async () => {
    if (!prepared || busy) return;
    setBusy('refresh');
    setError(null);
    try {
      const result = await prepareTimesheet(prepared.input, prepared.intent);
      setSheet({ id: result.id, currentVersion: result.current_version, entries: result.entries ?? null });
      setReviewed(new Set());
      setNotice(`Refreshed. The current version is ${result.current_version}.`);
    } catch (err) {
      fail(err, false);
    } finally {
      setBusy(null);
    }
  };

  const intentFor = (kind: 'approve' | 'correct'): string => {
    const id = decisionIntent?.kind === kind ? decisionIntent.id : newWorkLeaveIntentId();
    setDecisionIntent({ kind, id });
    return id;
  };

  const approve = async () => {
    if (!sheet || !canApprove) return;
    const intent = intentFor('approve');
    setBusy('approve');
    setError(null);
    setNotice(null);
    try {
      const result = await approveTimesheet(
        sheet.id,
        { expected_version: sheet.currentVersion, reviewed_entry_ids: [...reviewed], reason },
        intent,
      );
      setDecisionIntent(null);
      // The approved version copies the entries; their stored ids are new and unknown here.
      setSheet({
        ...sheet,
        currentVersion: result.version,
        entries: sheet.entries?.map((e) => ({ ...e, id: undefined })) ?? null,
      });
      setReviewed(new Set());
      setReason('');
      setNotice(`Approved by you as version ${result.version}. The original observations are kept.`);
    } catch (err) {
      fail(err, true);
    } finally {
      setBusy(null);
    }
  };

  const correct = async (entries: WorkLeaveCorrectionEntryInput[], why: string) => {
    if (!sheet || !canDecide) return;
    const intent = intentFor('correct');
    setBusy('correct');
    setError(null);
    setNotice(null);
    try {
      const result = await correctTimesheet(sheet.id, { expected_version: sheet.currentVersion, reason: why, entries }, intent);
      setDecisionIntent(null);
      setCorrecting(false);
      setSheet({
        ...sheet,
        currentVersion: result.version,
        entries: entries.map((e) => ({ ...e, leave_request_id: e.leave_request_id ?? null, entry_state: 'CORRECTED' })),
      });
      setReviewed(new Set());
      setNotice(`Correction saved as version ${result.version}, linked to the previous version.`);
    } catch (err) {
      setCorrecting(false);
      fail(err, true);
    } finally {
      setBusy(null);
    }
  };

  if (denied) {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <DeniedState title="Timesheet approval unavailable" error={denied} subject="timesheet" />
      </Box>
    );
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1200 }}>
      <Typography component="h1" variant="h5" gutterBottom>
        Timesheet approval
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        A timesheet is approved only by a person. Clock events and schedules never approve it, and
        missing time evidence never marks anyone absent.
      </Typography>
      {!online && <OfflineBanner />}

      <Paper component="form" onSubmit={(event) => { void prepare(event); }} variant="outlined" sx={{ p: 2, mb: 2 }} aria-label="Prepare a timesheet">
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'flex-start' }}>
          <TextField label="Staff ID" required value={staffId} onChange={(e) => setStaffId(e.target.value)}
            error={staffId !== '' && !UUID.test(staffId.trim())} helperText="The staff record identifier" />
          <TextField label="Period start" type="date" required value={periodStart}
            onChange={(e) => setPeriodStart(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField label="Period end" type="date" required value={periodEnd}
            onChange={(e) => setPeriodEnd(e.target.value)} slotProps={{ inputLabel: { shrink: true } }}
            error={!!periodStart && !!periodEnd && !periodValid(periodStart, periodEnd)} helperText="At most 31 days" />
          <Button type="submit" variant="contained" disabled={!formValid || !online || busy !== null} sx={{ minHeight: 48 }}>
            Prepare timesheet
          </Button>
        </Stack>
      </Paper>

      {busy && (
        <Box role="status" aria-live="polite" sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 2 }}>
          <CircularProgress size={20} aria-hidden />
          <Typography variant="body2">Working…</Typography>
        </Box>
      )}
      {error && (
        <InlineError error={error} subject="timesheet"
          action={error.kind === 'stale' ? <RefreshAction onRefresh={() => { void refresh(); }} disabled={busy !== null || !online} /> : undefined} />
      )}
      {notice && <Alert severity="success" role="status" sx={{ mb: 2 }}>{notice}</Alert>}

      {sheet && (
        <Paper variant="outlined" sx={{ p: 2 }} aria-labelledby="timesheet-version-title">
          <Typography id="timesheet-version-title" component="h2" variant="h6" gutterBottom>
            Current version {sheet.currentVersion}
          </Typography>
          {sheet.entries === null ? (
            <Alert severity="info" data-testid="entries-unavailable">
              The entries of version {sheet.currentVersion} cannot be shown here, so approval and
              correction are unavailable on this screen.
            </Alert>
          ) : sheet.entries.length === 0 ? (
            <Typography data-testid="entries-empty">No observations or leave in this period. Nobody has been marked absent.</Typography>
          ) : (
            <TimesheetEntriesTable entries={sheet.entries} reviewed={reviewed} disabled={busy !== null}
              onToggleReviewed={(id) => setReviewed((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id); else next.add(id);
                return next;
              })} />
          )}
          {sheet.entries !== null && unidentifiable && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              Some entries need review but cannot be confirmed on this screen yet, so approval is unavailable.
            </Alert>
          )}
          {sheet.entries !== null && !unidentifiable && !allReviewed && (
            <Typography variant="body2" sx={{ mt: 2 }}>
              Review every disputed, unresolved or leave-overlap entry before approving.
            </Typography>
          )}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: 2 }} alignItems={{ sm: 'center' }}>
            <TextField label="Approval note (optional)" value={reason} onChange={(e) => setReason(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 500 } }} sx={{ flex: 1 }} disabled={!canDecide} />
            <Button variant="contained" onClick={() => { void approve(); }} disabled={!canApprove} sx={{ minHeight: 48 }}>
              Approve as version {sheet.currentVersion + 1}
            </Button>
            <Button variant="outlined" onClick={() => setCorrecting(true)}
              disabled={!canDecide || (sheet.entries?.length ?? 0) === 0} sx={{ minHeight: 48 }}>
              Correct
            </Button>
          </Stack>
        </Paper>
      )}

      {sheet && sheet.entries && (
        <TimesheetCorrectionDialog open={correcting} entries={sheet.entries} baseVersion={sheet.currentVersion}
          submitting={busy === 'correct'} onCancel={() => setCorrecting(false)} onSubmit={(entries, why) => { void correct(entries, why); }} />
      )}
    </Box>
  );
}
