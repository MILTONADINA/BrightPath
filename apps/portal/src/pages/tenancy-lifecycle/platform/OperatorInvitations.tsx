import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Paper, Stack, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { InvitationLinkPanel } from '@/components/identity/InvitationLinkPanel';
import { useStepUp } from '@/components/web-session/useStepUp';
import { backendApi } from '@/lib/backend-api';
import type { IdentityInvitationIssued } from '@/lib/api/identity/identity-api-types';

interface Choice {
  id: string;
  state: string;
  version: number;
  masked_email: string;
  created_at: string;
}
type Action = 'revoke' | 'reissue';
type Page = { items: Choice[]; next_cursor: string | null };

async function digest(value: unknown) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value)));
  return `sha256:${Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

export default function OperatorInvitations({ tenantId }: { tenantId: string }) {
  const { requestStepUp } = useStepUp();
  const [after, setAfter] = useState<string | null>(null);
  const [result, setResult] = useState<IdentityInvitationIssued | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const mounted = useRef(false);
  const intent = useRef<{ key: string; id: string } | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const path = `/platform/tenants/${tenantId}/administrator-invitations`;
  const page = useQuery({
    queryKey: ['platform', 'administrator-invitations', tenantId, after],
    queryFn: async () => (await backendApi.get<Page>(path, {
      params: { limit: 25, ...(after ? { after } : {}) },
    })).data,
    retry: false,
    gcTime: 0,
  });
  async function submit(row: Choice, action: Action) {
    if (locked.current || !navigator.onLine || page.isFetching) return;
    locked.current = true;
    setBusy(true);
    setResult(null);
    setError('');
    try {
      const key = `${row.id}/${row.version}/${action}`;
      if (intent.current?.key !== key) intent.current = { key, id: crypto.randomUUID() };
      const body = { intent_id: intent.current.id, expected_version: row.version };
      const operation = `identity.platform_administrator.invitation_${action}`;
      const confirmed = await requestStepUp('PLATFORM_ROLE_GRANT', {
        idempotencyKey: await digest([operation, body.intent_id]),
        evidenceDigest: await digest({ operation, tenant_id: tenantId, invitation_id: row.id, ...body }),
      });
      if (!confirmed || !mounted.current || !navigator.onLine) {
        setError('Identity not confirmed. Nothing was submitted.');
        return;
      }
      const response = await backendApi.post<IdentityInvitationIssued>(`${path}/${row.id}/${action}`, body, {
        headers: { 'Idempotency-Key': body.intent_id, 'X-Request-Id': crypto.randomUUID() },
      });
      intent.current = null;
      if (!mounted.current) return;
      setResult(response.data);
      await page.refetch();
    } catch {
      setError('Could not confirm the outcome. Refresh the list before trying again.');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <Stack spacing={2}>
      <Typography variant="h6" component="h2">Administrator invitations</Typography>
      {error && <Alert severity="warning">{error}</Alert>}
      {result?.state === 'revoked' && <Alert severity="success">Invitation revoked.</Alert>}
      {result && result.state !== 'revoked' && <InvitationLinkPanel link={result.setup_link}
        linkShown={result.link_shown === true} onDismiss={() => setResult(null)} />}
      {page.isFetching ? <Alert severity="info">Loading invitations…</Alert> : page.isError ?
        <Alert severity="error">Invitations are unavailable.</Alert> : page.data?.items.map((row) => (
          <Paper key={row.id} variant="outlined" sx={{ p: 2 }}>
            <Typography>{row.masked_email} · {row.state} · {new Date(row.created_at).toLocaleString()}</Typography>
            {row.state === 'pending' && <>
              <Button disabled={busy} onClick={() => void submit(row, 'revoke')}>Revoke</Button>
              <Button disabled={busy} onClick={() => void submit(row, 'reissue')}>Reissue</Button>
            </>}
          </Paper>
        ))}
      {page.isSuccess && !page.isFetching && !page.data.items.length && <Alert severity="info">No invitations on this page.</Alert>}
      <Button disabled={busy || page.isFetching} onClick={() => void page.refetch()}>Refresh invitations</Button>
      {after && <Button disabled={busy} onClick={() => setAfter(null)}>First page</Button>}
      {page.data?.next_cursor && <Button disabled={busy} onClick={() => setAfter(page.data.next_cursor)}>Next page</Button>}
    </Stack>
  );
}
