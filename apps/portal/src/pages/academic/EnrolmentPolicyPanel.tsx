import { useMemo, useRef, useState } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import { backendApi } from '@/lib/api/backend-api-client';

/**
 * School administrator panel for the enrolment-prerequisite policy
 * (BP-ENROLMENT-CREATE-001, LB-07-ACADEMIC). Drafts a version from the kinds the
 * school names (no default), then publishes that draft. Publish stays disabled
 * until a draft exists. Each action keeps its client intent id so a retry after a
 * lost response resolves to the same version.
 */
type PolicyView = {
  id: string;
  version_no: number;
  status: string;
  prerequisite_kinds: string[];
};

const KIND_PATTERN = /^[A-Z][A-Z0-9_]{0,63}$/;

const REFUSAL_MESSAGES: Record<string, string> = {
  ENROLMENT_POLICY_INTENT_REUSED:
    'This draft was already saved with different kinds. Refresh and try again.',
  ENROLMENT_POLICY_NOT_DRAFT:
    'This version is already published. Draft a new version to change the policy.',
  ENROLMENT_POLICY_NOT_PUBLISHABLE:
    'This draft cannot be published as configured. Check the kinds and try again.',
  ENROLMENT_POLICY_PUBLISH_INTENT_REUSED:
    'This publication request was already used for another version. Refresh and try again.',
};

function refusalMessage(error: unknown): string {
  const response = (
    error as { response?: { status?: number; data?: { code?: string } } }
  )?.response;
  const code = response?.data?.code;
  // INV-VERIFY-191: no answer, a 408 or a 5xx leaves the outcome unknown.
  const status = response?.status;
  if (!code && (!status || status === 408 || status >= 500)) {
    return 'Not confirmed: the answer did not arrive. Try again with the same kinds; it will not be saved twice.';
  }
  return (
    (code && REFUSAL_MESSAGES[code]) ||
    'The policy could not be saved. Nothing changed. Try again.'
  );
}

export function EnrolmentPolicyPanel({
  organizationId,
}: {
  organizationId: string;
}) {
  const [kindsText, setKindsText] = useState('');
  const [draft, setDraft] = useState<PolicyView | null>(null);
  const [published, setPublished] = useState<PolicyView | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const markSaved = useUnsavedDraft(kindsText, busy);
  const draftIntent = useRef<{ key: string; intent: string } | null>(null);
  const publishIntent = useRef<{ key: string; intent: string } | null>(null);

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

  async function saveDraft() {
    setBusy(true);
    setMessage(null);
    const key = JSON.stringify({ organizationId, kinds });
    const existing = draftIntent.current;
    const intent =
      existing?.key === key ? existing.intent : crypto.randomUUID();
    draftIntent.current = { key, intent };
    try {
      const response = await backendApi.post('/enrolment-prerequisite-policies', {
        organization_id: organizationId,
        prerequisite_kinds: kinds,
        intent_id: intent,
      });
      setDraft(response.data as PolicyView);
      markSaved(kindsText);
      setMessage('Draft saved. Publish it when the kinds are final.');
    } catch (error) {
      setMessage(refusalMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function publishDraft() {
    if (!draft) return;
    setBusy(true);
    setMessage(null);
    const key = draft.id;
    const existing = publishIntent.current;
    const intent =
      existing?.key === key ? existing.intent : crypto.randomUUID();
    publishIntent.current = { key, intent };
    try {
      const response = await backendApi.post(
        `/enrolment-prerequisite-policies/${draft.id}/publish`,
        {
          organization_id: organizationId,
          intent_id: intent,
        },
      );
      setPublished(response.data as PolicyView);
      setDraft(null);
      setMessage('Policy published. Enrolment now uses these kinds.');
    } catch (error) {
      setMessage(refusalMessage(error));
    } finally {
      setBusy(false);
    }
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
      {published ? (
        <Alert severity="success">
          Version {published.version_no} is published with{' '}
          {published.prerequisite_kinds.join(', ')}.
        </Alert>
      ) : null}
      <TextField
        label="Prerequisite kinds"
        helperText="Comma-separated codes, for example ACCEPTED_OFFER"
        value={kindsText}
        onChange={(event) => setKindsText(event.target.value)}
        error={kindsText.length > 0 && !kindsValid}
        disabled={busy}
        fullWidth
      />
      <Stack direction="row" spacing={2}>
        <Button
          variant="outlined"
          onClick={() => { void saveDraft(); }}
          disabled={busy || !kindsValid}
        >
          Save draft
        </Button>
        <Button
          variant="contained"
          onClick={() => { void publishDraft(); }}
          disabled={busy || !draft}
        >
          Publish draft
        </Button>
      </Stack>
      {draft ? (
        <Typography variant="body2">
          Draft version {draft.version_no}: {draft.prerequisite_kinds.join(', ')}
        </Typography>
      ) : null}
      {message ? (
        <Alert role="status" severity={draft || published ? 'info' : 'warning'}>
          {message}
        </Alert>
      ) : null}
    </Stack>
  );
}
