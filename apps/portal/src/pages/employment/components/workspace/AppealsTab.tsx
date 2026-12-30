/**
 * Appeals tab (feature-16 US-16.4, FR-002, FR-014).
 *
 * An independent reviewer records the outcome of an appeal; the deciding actor
 * is refused by the server (APPEAL_REVIEWER_CONFLICT and related codes) and the
 * screen explains that another independent person must act. An upheld appeal
 * may get a restoration, which is a new linked transition: the earlier record
 * stays, and revoked access is not recreated automatically.
 */
import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import { APPEAL_OUTCOMES, newIntentId, recordRestoration, resolveAppeal, type AppealOutcome } from '../../employmentApi';
import { classifyEmploymentError, type EmploymentErrorKind } from '../../employmentErrors';
import { ErrorState } from '../PageStates';
import { ConfirmDialog } from './ConfirmDialog';
import { RecordListTab } from './RecordListTab';
import { field } from './RecordListTab.helpers';
import { dateOf, shortRef, type Section, type WorkspaceRecord } from './workspaceModel';

type Pending = { appeal: WorkspaceRecord; action: 'resolve' | 'restore' } | null;

const OUTCOME_LABELS: Record<AppealOutcome, string> = {
  upheld: 'Uphold the appeal (the earlier decision is not confirmed)',
  dismissed: 'Do not uphold the appeal (the earlier decision stands)',
};

export function AppealsTab({ section, online, onChanged }: { section: Section; online: boolean; onChanged: () => void }) {
  const [pending, setPending] = useState<Pending>(null);
  const [outcome, setOutcome] = useState<AppealOutcome | ''>('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<EmploymentErrorKind | null>(null);
  const intents = useRef(new Map<string, string>());

  /** One intent per appeal + action + outcome, reused when the same action is retried. */
  const intentFor = (key: string) => {
    const existing = intents.current.get(key);
    if (existing) return existing;
    const created = newIntentId();
    intents.current.set(key, created);
    return created;
  };

  const run = async () => {
    if (!pending) return;
    const { appeal, action } = pending;
    setPending(null);
    setBusy(true);
    setFailure(null);
    try {
      if (action === 'resolve' && outcome) {
        await resolveAppeal(appeal.id, outcome, intentFor(`${appeal.id}:resolve:${outcome}`));
      } else if (action === 'restore') {
        await recordRestoration(appeal.id, intentFor(`${appeal.id}:restore`));
      }
      onChanged();
    } catch (error) {
      setFailure(classifyEmploymentError(error).kind);
    } finally {
      setBusy(false);
      setOutcome('');
    }
  };

  const describe = (r: WorkspaceRecord) => {
    const result = field(r, 'outcome');
    const restored = field(r, 'restoration_transition_id');
    const actionsDisabled = busy || !online;
    let action = null;
    if (!result) {
      action = (
        <Button size="small" variant="outlined" disabled={actionsDisabled} onClick={() => setPending({ appeal: r, action: 'resolve' })}>
          Record outcome
        </Button>
      );
    } else if (result === 'upheld' && !restored) {
      action = (
        <Button size="small" variant="outlined" disabled={actionsDisabled} onClick={() => setPending({ appeal: r, action: 'restore' })}>
          Record restoration
        </Button>
      );
    }
    return {
      title: 'Appeal',
      detail: [
        dateOf(r, 'opened_at', 'created_at') ? `Opened ${dateOf(r, 'opened_at', 'created_at')}` : null,
        restored ? `Restoration recorded ${shortRef(restored)}` : null,
      ]
        .filter(Boolean)
        .join(' · '),
      status: result ?? field(r, 'status') ?? 'open',
      action,
    };
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {failure && <ErrorState kind={failure} />}
      <RecordListTab
        section={section}
        label="Appeals"
        emptyTitle="No appeal"
        emptyBody="No appeal has been made on this case."
        notice={
          <Alert severity="info" role="note">
            An appeal is heard by someone independent of the original decision. A restoration is recorded as a new step: the
            earlier finding, response, reasons and consequences stay in the record, and access that was removed is not given
            back automatically. Employment, access, custody and pay are each put right separately.
          </Alert>
        }
        describe={describe}
      />
      <ConfirmDialog
        open={pending?.action === 'resolve'}
        title="Record the appeal outcome"
        confirmLabel="Record outcome"
        onCancel={() => { setPending(null); setOutcome(''); }}
        onConfirm={() => { if (outcome) void run(); }}
      >
        <RadioGroup aria-label="Appeal outcome" value={outcome} onChange={(e) => setOutcome(e.target.value as AppealOutcome)}>
          {APPEAL_OUTCOMES.map((o) => (
            <FormControlLabel key={o} value={o} control={<Radio />} label={OUTCOME_LABELS[o]} />
          ))}
        </RadioGroup>
      </ConfirmDialog>
      <ConfirmDialog
        open={pending?.action === 'restore'}
        title="Record a restoration?"
        confirmLabel="Record restoration"
        onCancel={() => setPending(null)}
        onConfirm={() => void run()}
      >
        This adds a new restoration step linked to the appeal. Nothing earlier is deleted, and removed access must be granted
        again through its own approval.
      </ConfirmDialog>
    </Box>
  );
}
