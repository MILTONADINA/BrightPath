import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import { useAuth } from '@/contexts/AuthContext';
import {
  draftRestrictedFund,
  editRestrictedFund,
  listRestrictedFunds,
  moveRestrictedFund,
  type RestrictedFund,
} from '@/lib/api/restricted-funds';
import { FailureAlert } from '../FailureAlert';
import { WRITE_FAILED } from '../readError.helpers';
import { useOwnWrite } from '../self/useOwnWrite';
import { FundForm } from './FundForm';
import { FundRow } from './FundRow';

/** J175: draft, edit, approve (a second person), close and list restricted funds. */
export default function RestrictedFundsPanel() {
  const { user, getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId?.() ?? null;
  const [editing, setEditing] = useState<RestrictedFund | null>(null);
  const funds = useInfiniteQuery({
    queryKey: ['finance', 'restricted-funds', organizationId],
    queryFn: ({ pageParam }) => listRestrictedFunds(organizationId as string, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    enabled: !!organizationId,
    retry: false,
  });
  const write = useOwnWrite(() => {
    setEditing(null);
    void funds.refetch();
  });
  if (!organizationId) return <Alert severity="info" role="status">Choose a school first.</Alert>;
  const rows = funds.data?.pages.flatMap((page) => page.data) ?? [];
  const scope = (fund: RestrictedFund) => ({ organization_id: organizationId, expected_version: fund.version });
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h6">{editing ? 'Edit draft fund' : 'Draft a fund'}</Typography>
      <FundForm
        key={editing?.id ?? 'new'}
        initial={editing ?? undefined}
        submitLabel={editing ? 'Save draft' : 'Create draft'}
        busy={write.busy}
        onSubmit={(values) => void write.run((id) => (editing
          ? editRestrictedFund(editing.id, { ...scope(editing), ...values }, id)
          : draftRestrictedFund({ organization_id: organizationId, ...values }, id)))}
      />
      {editing && <Button onClick={() => setEditing(null)} sx={{ minHeight: 48, alignSelf: 'flex-start' }}>Cancel edit</Button>}
      {write.error != null && <FailureAlert error={write.error} fallback={WRITE_FAILED} />}
      {funds.isLoading && <CircularProgress aria-label="Loading funds" />}
      {funds.error && <FailureAlert error={funds.error} onRetry={() => void funds.refetch()} />}
      {!funds.error && funds.data && rows.length === 0 && <Typography>No restricted funds yet.</Typography>}
      {rows.map((fund) => (
        <FundRow
          key={fund.id}
          fund={fund}
          mine={fund.created_by === user?.id}
          busy={write.busy}
          onEdit={() => setEditing(fund)}
          onMove={(action) => void write.run((id) => moveRestrictedFund(fund.id, action, scope(fund), id))}
        />
      ))}
      {funds.hasNextPage && (
        <Button onClick={() => void funds.fetchNextPage()} disabled={funds.isFetchingNextPage} sx={{ minHeight: 48 }}>
          Load more
        </Button>
      )}
    </Box>
  );
}
