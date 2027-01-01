import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { withStepUp } from '@/lib/web-session/step-up-broker';
import { callOperation } from './recordApi';
import LmsGovernanceApprovals from './LmsGovernanceApprovals';
import LmsResourceDrafts from './LmsResourceDrafts';
import { useIntent } from './lmsGovernance';

interface Draft {
  id: string;
  version: number;
  proofKind: string;
  action: string;
  reason: string;
  evidenceRef: string;
  receiptRef: string;
  profileId: string;
}
interface Page { items: Draft[]; nextAfter: string | null }
const family = 'offline-quiz-proofs';

function Reviews({ schoolId }: { schoolId: string }) {
  const [page, setPage] = useState<Page>();
  const [selected, select] = useState<Draft>();
  const [notice, setNotice] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const generation = useRef(0);
  const intent = useIntent();

  useEffect(() => {
    let active = true;
    async function load(after?: string) {
      const turn = ++generation.current;
      setPage(undefined);
      select(undefined);
      setFailed(false);
      try {
        const result = await callOperation<Page>('LmsGovernedRecordsReadsController_pending', {
          path: { family }, params: { schoolId, after, limit: 10 },
        });
        if (active && turn === generation.current) setPage(result);
      } catch {
        if (active && turn === generation.current) setFailed(true);
      }
    }
    reload.current = load;
    const refresh = () => { if (!sending.current) void load(); };
    refresh();
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      reload.current = undefined;
      window.removeEventListener('focus', refresh);
    };
  }, [schoolId]);
  const reload = useRef<((after?: string) => Promise<void>) | undefined>(undefined);

  async function approve(draft: Draft) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setNotice('');
    const intentId = intent({ schoolId, draft: draft.id });
    try {
      await withStepUp('SCHOOL_DUTY', () => {
        if (!reload.current) throw new Error('Review closed');
        return callOperation('LmsGovernedRecordsController_publish', {
          path: { family, draftId: draft.id }, data: { schoolId, intentId },
          headers: { 'Idempotency-Key': intentId },
        });
      });
      setNotice('Approval recorded.');
    } catch {
      setNotice('Approval was not confirmed. Check the refreshed list before trying again.');
    } finally {
      sending.current = false;
      setBusy(false);
      void reload.current?.();
    }
  }

  return <Stack spacing={2} aria-busy={busy || (!page && !failed)}>
    {notice && <Typography role="status">{notice}</Typography>}
    {failed && <Alert severity="warning">Unable to load approvals. Check your connection and school appointment.</Alert>}
    {!page && !failed && <Typography role="status">Loading approvals…</Typography>}
    {page?.items.length === 0 && <Typography>No proofs awaiting your approval on this page.</Typography>}
    {page?.items.map(row => <Button key={row.id} disabled={busy} onClick={() => select(row)}>
      {row.proofKind.replace(/_/g, ' ')} · Version {row.version} · {row.reason}
    </Button>)}
    {selected && <Stack spacing={1} component="section" aria-label="Proposed change">
      <Typography variant="h6">{selected.action === 'withdraw' ? 'Withdraw' : 'Record'} offline quiz proof</Typography>
      <Typography>Profile: {selected.profileId}. Proof: {selected.proofKind.replace(/_/g, ' ')}.</Typography>
      <Typography>Reason: {selected.reason}</Typography>
      <Typography>Receipt: {selected.receiptRef}. Evidence: {selected.evidenceRef}.</Typography>
      <Button variant="contained" disabled={busy} onClick={() => void approve(selected)}>Approve</Button>
      <Typography>Sending a draft back is not available.</Typography>
    </Stack>}
    {page?.nextAfter && <Button disabled={busy} onClick={() => void reload.current?.(page.nextAfter ?? undefined)}>Next page</Button>}
    <Button disabled={busy} onClick={() => void reload.current?.()}>Refresh from first page</Button>
  </Stack>;
}

export default function LmsApprovals() {
  const { user, profile, getCurrentOrganizationId } = useAuth();
  const schoolId = getCurrentOrganizationId();
  return <Stack spacing={2} sx={{ p: 2, maxWidth: 720, overflowWrap: 'anywhere' }}>
    <Typography variant="h4" component="h1">Learning approvals</Typography>
    <Typography>Learning resources, transfer limits and offline quiz proofs for your school. Discussion holds and retention decisions are not available.</Typography>
    {schoolId && user && profile?.tenant_id
      ? <Stack spacing={3} key={`${profile.tenant_id}:${user.id}:${schoolId}`}>
          <LmsGovernanceApprovals schoolId={schoolId} />
          <LmsResourceDrafts schoolId={schoolId} />
          <Typography variant="h5" component="h2">Offline quiz proofs</Typography>
          <Reviews schoolId={schoolId} />
        </Stack>
      : <Alert severity="info">Select a school to review its drafts.</Alert>}
  </Stack>;
}
