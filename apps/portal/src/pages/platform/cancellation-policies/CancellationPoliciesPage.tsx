/**
 * Platform operator: a tenant's cancellation policy, drafted by one person and
 * published by another (J136). The tenant and the draft are chosen from server
 * lists; the backend decides every step.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { fetchDrafts, fetchTenants } from './cancellation-policies-api';
import DraftForm from './DraftForm';
import DraftList from './DraftList';
import ReadFailure from './ReadFailure';

const KEY = ['platform', 'cancellation-policies'];

export default function CancellationPoliciesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [tenantId, setTenantId] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const tenants = useInfiniteQuery({
    queryKey: [...KEY, 'tenants'],
    retry: false,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => fetchTenants(pageParam),
    getNextPageParam: (last) => (last.meta.hasMore ? last.meta.nextCursor : undefined),
  });
  const drafts = useInfiniteQuery({
    queryKey: [...KEY, 'drafts', tenantId],
    enabled: tenantId !== '',
    retry: false,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => fetchDrafts(tenantId, pageParam),
    getNextPageParam: (last) => (last.meta.hasMore ? last.meta.nextCursor : undefined),
  });

  const changed = (message: string) => {
    setNotice(message);
    void queryClient.invalidateQueries({ queryKey: [...KEY, 'drafts', tenantId] });
  };

  const tenantRows = tenants.data?.pages.flatMap((p) => p.data) ?? [];
  const draftRows = drafts.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography variant="h4" component="h1">Cancellation policies</Typography>
      <Typography variant="body2">
        One platform operator drafts a tenant&apos;s policy and a different operator publishes it. The wording
        and periods are yours: have them reviewed before launch.
      </Typography>
      {notice && <Alert severity="success" role="status" onClose={() => setNotice(null)}>{notice}</Alert>}
      {tenants.isLoading ? (
        <Skeleton variant="rounded" height={56} aria-label="Loading tenants" />
      ) : tenants.isError && !tenants.data ? (
        <ReadFailure error={tenants.error} onRetry={() => void tenants.refetch()} />
      ) : tenantRows.length === 0 ? (
        <Alert severity="info" role="status">There is no tenant yet.</Alert>
      ) : (
        <>
          <TextField select label="Tenant" value={tenantId}
            onChange={(e) => { setTenantId(e.target.value); setNotice(null); }}>
            {tenantRows.map((t) => <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>)}
          </TextField>
          {tenants.hasNextPage && (
            <Button sx={{ alignSelf: 'flex-start', minHeight: 48 }} disabled={tenants.isFetchingNextPage}
              onClick={() => void tenants.fetchNextPage()}>
              Load more tenants
            </Button>
          )}
          {tenants.isFetchNextPageError && (
            <ReadFailure error={tenants.error} onRetry={() => void tenants.fetchNextPage()} />
          )}
        </>
      )}
      {tenantId !== '' && (
        <>
          {drafts.isLoading ? (
            <Skeleton variant="rounded" height={160} aria-label="Loading drafts" />
          ) : drafts.isError && !drafts.data ? (
            <ReadFailure error={drafts.error} onRetry={() => void drafts.refetch()} />
          ) : draftRows.length === 0 ? (
            <Alert severity="info" role="status">No cancellation policy has been drafted for this tenant.</Alert>
          ) : (
            <DraftList drafts={draftRows} userId={user?.id} onPublished={changed} />
          )}
          {drafts.hasNextPage && (
            <Button sx={{ alignSelf: 'flex-start', minHeight: 48 }} disabled={drafts.isFetchingNextPage}
              onClick={() => void drafts.fetchNextPage()}>
              Load more drafts
            </Button>
          )}
          {drafts.isError && drafts.data && (
            <ReadFailure error={drafts.error} onRetry={() => void drafts.refetch()} />
          )}
          <DraftForm key={tenantId} tenantId={tenantId} onSaved={() => changed('Draft saved. Another operator must publish it.')} />
        </>
      )}
    </Box>
  );
}
