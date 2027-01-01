import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardContent,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { DraftFields } from './RegistrationDraftFields';
import { draftFields } from './registrationRuleInput';
import { useAuth } from '@/contexts/AuthContext';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { newAcademicIntentId } from '@/lib/api/academic-versions';
import { useActingSchool } from '@/pages/academic/enrolment/useActingSchool';
import { callOperation } from './recordApi';

const families = ['registration_policy', 'late_transition_policy'] as const;
type Family = (typeof families)[number];
type Version = {
  version: number;
  action: 'draft' | 'publish';
  reason: string;
  effectiveFrom: string;
  ownDraft: boolean;
  limits?: { kind: string; limit: number }[];
  authority?: string;
  transitionKinds?: string[];
  notation?: string;
  noticeRequired?: boolean;
  refundRequired?: boolean;
};
type History = { items: Version[]; before?: number };
function RuleDetails({ row }: { row: Version }) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="h6" component="h3">
          {row.action === 'draft' ? 'Draft' : 'Published'} · Version {row.version}
        </Typography>
        <Typography>
          Effective from {row.effectiveFrom} · {row.reason}
        </Typography>
        {row.limits ? (
          <>
            {row.limits.map((x) => (
              <Typography key={x.kind}>
                {x.kind}: {x.limit}
              </Typography>
            ))}
            <Typography>Accommodation authority: {row.authority ?? 'None'}</Typography>
          </>
        ) : (
          <>
            <Typography>
              Late changes: {row.transitionKinds?.join(', ')} · Notation: {row.notation ?? 'None'}
            </Typography>
            <Typography>
              Notice decision: {row.noticeRequired ? 'Required' : 'Not required'} · Refund decision:{' '}
              {row.refundRequired ? 'Required' : 'Not required'}
            </Typography>
          </>
        )}
      </CardContent>
    </Card>
  );
}
function Rules({
  schoolId,
  family,
  principal,
  intents,
}: {
  schoolId: string;
  family: Family;
  principal: string;
  intents: Map<string, string>;
}) {
  const draft = useIsOperationAdmitted(`tertiary.${family}.draft`);
  const publish = useIsOperationAdmitted(`tertiary.${family}.publish`);
  const [history, setHistory] = useState<History>();
  const [revision, reload] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const sending = useRef(false);
  const head = history?.items[0];
  const late = family === families[1];
  useEffect(() => {
    let current = true;
    setHistory(undefined);
    setError('');
    setBusy(true);
    void callOperation<History>('RegistrationRulesController_history', {
      path: { family },
      params: { schoolId },
    })
      .then((data) => {
        if (current) setHistory(data);
      })
      .catch(() => {
        if (current) setError('Rules unavailable. Check your school access or try again.');
      })
      .finally(() => {
        if (current) setBusy(false);
      });
    return () => {
      current = false;
    };
  }, [schoolId, family, revision]);
  async function more() {
    if (!history?.before || sending.current) return;
    sending.current = true;
    setBusy(true);
    try {
      const page = await callOperation<History>('RegistrationRulesController_history', {
        path: { family },
        params: { schoolId, before: history.before },
      });
      setHistory({ ...page, items: [...history.items, ...page.items] });
    } catch {
      setHistory(undefined);
      setError('Cannot load older rules. Reload to retry.');
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  async function send(action: 'draft' | 'publish', form: FormData) {
    if (sending.current || busy || !history) return;
    const reason = String(form.get('reason') ?? '').trim();
    const fields = action === 'draft' ? draftFields(form, late) : {};
    if (!fields || !reason) {
      setError('Enter a reason and complete the required fields.');
      return;
    }
    const data = { schoolId, action, baseVersion: head?.version ?? 0, reason, ...fields };
    const digest = JSON.stringify([principal, family, data]);
    const intentId = intents.get(digest) ?? newAcademicIntentId();
    intents.set(digest, intentId);
    sending.current = true;
    setBusy(true);
    setError('');
    try {
      await callOperation('RegistrationRulesController_record', {
        path: { family },
        data: { ...data, intentId },
        headers: { 'Idempotency-Key': intentId },
      });
      intents.delete(digest);
      setHistory(undefined);
      reload((x) => x + 1);
    } catch (e) {
      const status = (e as { response?: { status?: number } })?.response?.status;
      if (status === 409 || status === 403) setHistory(undefined);
      setError(
        status === 403
          ? 'Ask your institution to name a different publisher or check your access.'
          : status === 409
            ? 'These rules have changed. Reload before continuing.'
            : 'Could not confirm the change. Check the fields and retry with the same details.'
      );
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  return (
    <Stack spacing={2}>
      {busy && <Typography role="status">Loading registration rules…</Typography>}
      {error && <Alert severity="error">{error}</Alert>}
      <Button disabled={busy} onClick={() => reload((x) => x + 1)}>
        Reload
      </Button>
      {history && (
        <>
          {!head && (
            <Alert severity="info">Unavailable until the institution publishes its policy.</Alert>
          )}
          {head && <RuleDetails row={head} />}
          {head?.action === 'draft' && (head.ownDraft || !publish) && (
            <Alert severity="info">
              Invite another person and name them as publisher to approve this draft.
            </Alert>
          )}
          {head?.action === 'draft' && !head.ownDraft && publish && (
            <Stack
              component="form"
              spacing={1}
              onSubmit={(e) => {
                e.preventDefault();
                void send('publish', new FormData(e.currentTarget));
              }}
            >
              <TextField label="Publication reason" name="reason" />
              <Button type="submit" disabled={busy}>
                Publish version {head.version}
              </Button>
            </Stack>
          )}
          {draft && (
            <Stack
              component="form"
              spacing={2}
              onSubmit={(e) => {
                e.preventDefault();
                void send('draft', new FormData(e.currentTarget));
              }}
            >
              <Typography component="h2" variant="h6">
                New institution-wide draft
              </Typography>
              <DraftFields late={late} />
              <TextField label="Reason" name="reason" />
              <Button type="submit" variant="contained" disabled={busy}>
                Save draft
              </Button>
            </Stack>
          )}
          {history.items.length > 1 && (
            <Typography variant="h6" component="h2">
              Previous versions
            </Typography>
          )}
          {history.items.slice(1).map((row) => (
            <RuleDetails key={row.version} row={row} />
          ))}
          {history.before && (
            <Button disabled={busy} onClick={() => void more()}>
              Older versions
            </Button>
          )}
        </>
      )}
    </Stack>
  );
}
export default function RegistrationRulesPage() {
  const { organizationId, personId, ownGrants } = useActingSchool();
  const { profile } = useAuth();
  const [selected, pick] = useState<Family>();
  const firstDraft = useIsOperationAdmitted('tertiary.registration_policy.draft');
  const firstPublish = useIsOperationAdmitted('tertiary.registration_policy.publish');
  const family = selected ?? (firstDraft || firstPublish ? families[0] : families[1]);
  const intents = useRef(new Map<string, string>());
  if (!organizationId || !personId || !profile?.tenant_id)
    return (
      <Alert severity="info">
        {ownGrants.isLoading ? 'Loading school…' : 'Choose an acting school first.'}
      </Alert>
    );
  return (
    <Stack spacing={2}>
      <Typography variant="h4" component="h1">
        Registration rules
      </Typography>
      <Tabs aria-label="Registration rules" value={family} onChange={(_, v: Family) => pick(v)}>
        <Tab value={families[0]} label="Registration" />
        <Tab value={families[1]} label="Late changes" />
      </Tabs>
      <Rules
        key={JSON.stringify([profile.tenant_id, personId, organizationId, family])}
        principal={JSON.stringify([profile.tenant_id, personId])}
        family={family}
        schoolId={organizationId}
        intents={intents.current}
      />
    </Stack>
  );
}
