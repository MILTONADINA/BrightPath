import { useMemo, useState } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import { useEnrolmentWrite } from './enrolment/useEnrolmentWrite';

/**
 * School administrator panel for the enrolment-prerequisite policy
 * (BP-ENROLMENT-CREATE-001, LB-07-ACADEMIC). Drafts a version from the kinds the
 * school names (no default), then publishes that draft. Publish stays disabled
 * until a draft exists. An unknown outcome keeps the intent, so the same press
 * resolves to the same version (feature 31 FR-040).
 */
export type PolicyView = {
  id: string;
  version_no: number;
  status: string;
  prerequisite_kinds: string[];
};

const KIND_PATTERN = /^[A-Z][A-Z0-9_]{0,63}$/;
const targetSx = { minBlockSize: 48 } as const;

export function EnrolmentPolicyPanel({
  organizationId,
  current = null,
  onPublished,
}: {
  organizationId: string;
  /** The school's published policy as read, or null when none is known. */
  current?: PolicyView | null;
  onPublished?: (policy: PolicyView) => void;
}) {
  const [kindsText, setKindsText] = useState('');
  const [draft, setDraft] = useState<PolicyView | null>(null);
  const [published, setPublished] = useState<PolicyView | null>(null);
  const [notice, setNotice] = useState<{ severity: 'info' | 'error'; text: string } | null>(null);
  const drafting = useEnrolmentWrite<PolicyView>();
  const publishing = useEnrolmentWrite<PolicyView>();
  const busy = drafting.state === 'busy' || publishing.state === 'busy';
  const unresolved = drafting.state === 'unknown' || publishing.state === 'unknown';
  const markSaved = useUnsavedDraft(kindsText, busy || unresolved);

  const kinds = useMemo(
    () =>
      kindsText
        .split(',')
        .map((kind) => kind.trim())
        .filter((kind) => kind.length > 0),
    [kindsText],
  );
  const kindsValid =
    kinds.length > 0 && kinds.every((kind) => KIND_PATTERN.test(kind));
  const inForce = published ?? current;

  async function saveDraft() {
    setNotice(null);
    const result = await drafting.send('/enrolment-prerequisite-policies', {
      organization_id: organizationId,
      prerequisite_kinds: kinds,
    });
    if (!result) return;
    if (result.saved === false) return setNotice({ severity: 'error', text: result.problem });
    setDraft(result.data);
    markSaved(kindsText);
    setNotice({ severity: 'info', text: 'Draft saved. Publish it when the kinds are final.' });
  }

  async function publishDraft() {
    if (!draft) return;
    setNotice(null);
    const result = await publishing.send(`/enrolment-prerequisite-policies/${draft.id}/publish`, {
      organization_id: organizationId,
    });
    if (!result) return;
    if (result.saved === false) return setNotice({ severity: 'error', text: result.problem });
    setPublished(result.data);
    setDraft(null);
    onPublished?.(result.data);
    setNotice({ severity: 'info', text: 'Policy published. Enrolment now uses these kinds.' });
  }

  return (
    <Stack spacing={2} component="section" aria-labelledby="enrol-policy-title">
      <Typography id="enrol-policy-title" variant="h6" component="h2">
        Enrolment prerequisites
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Name the prerequisite kinds that count as an authorized basis for
        enrolment. No kind is assumed until you enter one.
      </Typography>
      {inForce ? (
        <Alert severity="success">
          Version {inForce.version_no} is published with{' '}
          {inForce.prerequisite_kinds.join(', ')}.
        </Alert>
      ) : null}
      <TextField
        label="Prerequisite kinds"
        helperText="Comma-separated codes, for example ACCEPTED_OFFER"
        value={kindsText}
        onChange={(event) => setKindsText(event.target.value)}
        error={kindsText.length > 0 && !kindsValid}
        disabled={busy || unresolved}
        fullWidth
      />
      <Stack direction="row" spacing={2}>
        <Button
          variant="outlined"
          onClick={() => { void saveDraft(); }}
          disabled={busy || publishing.state === 'unknown' || !kindsValid}
          sx={targetSx}
        >
          Save draft
        </Button>
        <Button
          variant="contained"
          onClick={() => { void publishDraft(); }}
          disabled={busy || drafting.state === 'unknown' || !draft}
          sx={targetSx}
        >
          Publish draft
        </Button>
      </Stack>
      {draft ? (
        <Typography variant="body2">
          Draft version {draft.version_no}: {draft.prerequisite_kinds.join(', ')}
        </Typography>
      ) : null}
      {notice ? (
        <Alert role={notice.severity === 'error' ? 'alert' : 'status'} severity={notice.severity}>
          {notice.text}
        </Alert>
      ) : null}
    </Stack>
  );
}
