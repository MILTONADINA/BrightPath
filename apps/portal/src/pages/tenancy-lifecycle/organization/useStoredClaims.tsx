import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import { backendApi } from '@/lib/backend-api';
import { DENIED_COPY, isDenied } from '../lifecycle-screen-shared';
import { organizationRefusalMessage } from './organization-screen-shared';
import { useStepUpLapse } from './step-up-lapse';

interface Claim { id: string; tenant_id: string }
interface Page<T> { items: T[]; next_cursor: string | null }

// Never persist DNS challenges or reuse a page across a change of tenant.
export function useStoredClaims<T extends Claim>(tenantId: string, base: string) {
  const [cursor, setCursor] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const lapsed = useStepUpLapse();
  const [page, setPage] = useState<Page<T> | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [claim, select] = useState<T | null>(null);
  useEffect(() => {
    let current = true;
    setFailure(null);
    setPage(null);
    select(null);
    async function read() {
      try {
        const { data } = await backendApi.get<Page<T>>(base, { params: cursor ? { cursor } : {} });
        if (!current) return;
        if (!data.items.every((item) => item.tenant_id === tenantId)) {
          setFailure(DENIED_COPY);
          return;
        }
        setPage(data);
        select(data.items[0] ?? null);
      } catch (error) {
        if (current && !lapsed(error)) setFailure(isDenied(error) ? DENIED_COPY : organizationRefusalMessage(error));
      }
    }
    void read();
    return () => { current = false; };
    // The handler only reads the gate's stable callback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, tenantId, cursor, retry]);

  function setClaim(next: T) {
    if (next.tenant_id !== tenantId) {
      setFailure(DENIED_COPY);
      return;
    }
    select(next);
    setPage((prev) => prev && ({ ...prev, items: prev.items.map((item) => item.id === next.id ? next : item) }));
  }

  const status = failure ? (
    <Alert severity="error" action={<Button onClick={() => setRetry(retry + 1)}>Retry</Button>}>{failure}</Alert>
  ) : !page ? <Skeleton aria-label="Loading claims" /> : null;

  function choices(label: (item: T) => string, busy: boolean, reset: () => void) {
    if (!page || (page.items.length < 2 && !cursor && !page.next_cursor)) return null;
    return (
      <Stack direction="row" flexWrap="wrap" aria-label="Saved claims">
        {cursor && <Button disabled={busy} onClick={() => { reset(); setCursor(null); }}>First page</Button>}
        {page.items.map((item) => (
          <Button key={item.id} disabled={busy} aria-pressed={item.id === claim?.id}
            onClick={() => { reset(); select(item); }}>{label(item)}</Button>
        ))}
        {page.next_cursor && <Button disabled={busy} onClick={() => { reset(); setCursor(page.next_cursor); }}>Next page</Button>}
      </Stack>
    );
  }
  return { claim, setClaim, status, choices };
}
