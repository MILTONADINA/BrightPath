import { useCallback, useEffect, useState } from 'react';
import { Alert, AlertTitle, Box, Button, Typography } from '@mui/material';
import {
  type PolicyDraft,
  type PolicyElements,
  type PolicyVersion,
  latestPolicyDraft,
  listPolicyHistory,
  publishDraft,
  savePolicyDraft,
} from './institutionsApi';
import { POLICY_FIELD_LABELS, type InstitutionErrorState, institutionErrorState } from './institutionErrors';
import { InstitutionStateNotice } from './InstitutionStateNotice';
import { InstitutionPolicyHistory } from './InstitutionPolicyHistory';
import { InstitutionPolicyForm } from './InstitutionPolicyForm';
import { DraftReview } from './DraftReview';
import { useDraftAct } from './useDraftAct';

const EMPTY: PolicyElements = { age: {}, guardian: {}, calendar: {}, grading: {}, attendance: {} };
const yesNo = (v: boolean) => (v ? 'Yes' : 'No');

const reviewRows = (d: PolicyDraft) =>
  [
    ['Effective from', new Date(d.effective_from).toLocaleString()],
    ['Age of majority', String(d.age_of_majority_years)],
    ['Minors need a guardian', yesNo(d.minor_requires_guardian)],
    ['Guardian access to adults', d.adult_guardian_access === 'none' ? 'Never' : 'Only with the adult’s own grant'],
    ['Calendar', d.calendar_ref],
    ['Time zone', d.timezone],
    ['Grading scheme', d.grading_scheme_ref],
    ['Attendance mode', d.attendance_mode === 'daily' ? 'Daily' : 'Per session'],
    ['Tell guardians about a minor’s absence', yesNo(d.notify_guardian_of_minor_absence)],
  ] as const;

/** US-62.3 policy editor: one person drafts, another publishes. Keyed by school. */
export function InstitutionPolicyEditor({ organizationId }: { organizationId: string }) {
  const [history, setHistory] = useState<PolicyVersion[]>([]);
  const [historyState, setHistoryState] = useState<InstitutionErrorState | null>(null);
  const [form, setForm] = useState<PolicyElements>(EMPTY);
  const [effectiveFrom, setEffectiveFrom] = useState('');

  const loadHistory = useCallback(async () => {
    try {
      setHistory((await listPolicyHistory(organizationId)).items);
      setHistoryState(null);
    } catch (error) {
      setHistoryState(institutionErrorState(error));
    }
  }, [organizationId]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const { latest, loadState, failure, busy, act } = useDraftAct(organizationId, latestPolicyDraft, loadHistory);

  const set = <K extends keyof PolicyElements>(element: K, patch: Partial<PolicyElements[K]>) =>
    setForm((f) => ({ ...f, [element]: { ...f[element], ...patch } }));

  const save = () => {
    if (!latest) return;
    const body = {
      ...form,
      base_version_no: latest.current_version_no,
      effective_from: new Date(effectiveFrom).toISOString(),
    };
    void act('policy.draft', body, (intent) => savePolicyDraft(organizationId, body, intent));
  };

  const draft = latest?.draft ?? null;

  return (
    <Box component="section" aria-labelledby="policy-editor-title" sx={{ maxWidth: 720 }}>
      <Typography id="policy-editor-title" variant="h5" component="h2" sx={{ mb: 1 }}>
        Institution policy
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Rules follow each learner’s age and relationships under this policy, not the institution type. Publishing creates
        a new version; earlier versions are kept.
      </Typography>

      {failure?.kind === 'incomplete' && (
        <Alert severity="warning" role="alert" sx={{ mb: 2 }}>
          <AlertTitle>The policy is incomplete</AlertTitle>
          Missing: {failure.missing.map((m) => POLICY_FIELD_LABELS[m] ?? m).join(', ')}
        </Alert>
      )}
      {failure && failure.kind !== 'incomplete' && <Box sx={{ mb: 2 }}><InstitutionStateNotice state={failure} /></Box>}
      {loadState && <InstitutionStateNotice state={loadState} />}

      {latest && (
        <>
          <InstitutionPolicyForm form={form} effectiveFrom={effectiveFrom} onEffectiveFrom={setEffectiveFrom} onChange={set} />
          <Button sx={{ mt: 2 }} variant="contained" onClick={save} disabled={busy || !effectiveFrom}>
            Save draft
          </Button>
        </>
      )}
      {draft && (
        <DraftReview
          rows={reviewRows(draft)}
          busy={busy}
          onPublish={() => {
            void act('policy.publish', [draft.id, draft.draft_no], (intent) =>
              publishDraft(organizationId, 'policy/publications', draft, intent),
            );
          }}
        />
      )}

      <Typography variant="h6" component="h3" sx={{ mt: 4, mb: 1 }}>Version history</Typography>
      {historyState ? <InstitutionStateNotice state={historyState} /> : <InstitutionPolicyHistory versions={history} />}
    </Box>
  );
}
