/** /admin/conduct/purpose-grants: feature 60 FR-024 list and FR-022 ceremonies (J141). */
import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { fetchPurposeGrants, type PurposeGrantRow } from '@/lib/api/disciplinary/conduct-authority';
import { PARTITION_PURPOSE } from '../conduct-copy';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { projectionAdmits } from '@/pages/admin/role-grants/grant-access';
import { AuthorityFrame, AuthorityReadError } from './AuthorityFrame';
import { CeremonyDialog, type CeremonyRequest } from './CeremonyDialog';
import { COPY, formatDay } from './authority-copy';

const PURPOSE_GRANT_DUTY = 'BP-CONDUCT-PURPOSE-GRANT-READ-001:APPROVE';

function stateText(row: PurposeGrantRow): string {
  if (row.withdrawn_at) return `Withdrawn ${formatDay(row.withdrawn_at, '')}`;
  if (row.expires_at && new Date(row.expires_at) <= new Date()) return 'Ended';
  return row.renewed ? 'Renewed' : 'Current';
}

function Grants({ schoolId }: { schoolId: string }) {
  const [request, setRequest] = useState<CeremonyRequest | null>(null);
  const query = useInfiniteQuery({
    queryKey: ['conduct-purpose-grants', schoolId],
    queryFn: ({ pageParam }) => fetchPurposeGrants(schoolId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  if (query.isPending) return <Skeleton variant="rounded" height={120} />;
  if (query.isError && !query.data) {
    return <AuthorityReadError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const pages = query.data?.pages ?? [];
  const rows = pages.flatMap((page) => page.data);
  const mandate = pages[0]?.ceremony;
  const ready = mandate?.policy_version_id ? { purpose: mandate } : null;
  const ask = (title: string, step: CeremonyRequest['step'], version: number) =>
    ready && setRequest({ title, step, expectedVersion: version, mandates: ready });
  return (
    <>
      {!ready && <Alert severity="info">{COPY.noMandate}</Alert>}
      {ready && (
        <Button variant="contained" sx={{ justifySelf: 'start', minBlockSize: 48 }} onClick={() => ask('Grant access', { kind: 'purpose.issue' }, 0)}>
          Grant access
        </Button>
      )}
      {query.isError && <AuthorityReadError error={query.error} onRetry={() => void query.fetchNextPage()} />}
      {rows.length === 0 && <Typography role="status">No purpose grants yet.</Typography>}
      {rows.map((row) => {
        const name = row.principal_name ?? 'Name not recorded';
        const live = !row.withdrawn_at;
        return (
          <Paper key={row.id} variant="outlined" sx={{ p: 2 }}>
            <Typography component="h2" variant="subtitle1">
              {name}: {PARTITION_PURPOSE[row.partition] ?? row.partition}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {stateText(row)}. Ends: {formatDay(row.expires_at, 'no end recorded')}
            </Typography>
            {ready && live && (
              <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                {!row.renewed && (
                  <Button variant="outlined" sx={{ minBlockSize: 48 }} aria-label={`Renew: ${name}`} onClick={() => ask('Renew access', { kind: 'purpose.renew', id: row.id }, row.version)}>
                    Renew
                  </Button>
                )}
                <Button variant="outlined" sx={{ minBlockSize: 48 }} aria-label={`Withdraw: ${name}`} onClick={() => ask('Withdraw access', { kind: 'purpose.withdraw', id: row.id }, row.version)}>
                  Withdraw
                </Button>
              </Stack>
            )}
          </Paper>
        );
      })}
      {query.hasNextPage && (
        <Button onClick={() => void query.fetchNextPage()} sx={{ minBlockSize: 48 }}>
          {COPY.more}
        </Button>
      )}
      {request && (
        <CeremonyDialog
          schoolId={schoolId}
          request={request}
          onClose={() => setRequest(null)}
          onDone={() => {
            setRequest(null);
            void query.refetch();
          }}
        />
      )}
    </>
  );
}

export default function PurposeGrantsPage() {
  const allowed = projectionAdmits(useCapabilityProjection(), PURPOSE_GRANT_DUTY);
  return (
    <AuthorityFrame title="Conduct access grants" allowed={allowed}>
      {(schoolId) => <Grants schoolId={schoolId} />}
    </AuthorityFrame>
  );
}
