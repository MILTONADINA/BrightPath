import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { EVIDENCE_FAMILIES, listEvidenceInForce, type EvidenceFamilyKey } from '@/lib/api/alumni-evidence';
import { FailureAlert } from '../FailureAlert';
import PendingSubmissions from './PendingSubmissions';

/** J177-J179: the evidence versions in force, one family at a time. */
export default function EvidencePanel() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId?.() ?? null;
  const [family, setFamily] = useState<EvidenceFamilyKey>('metric-values');
  const list = useInfiniteQuery({
    queryKey: ['alumni', 'evidence', family, organizationId],
    queryFn: ({ pageParam }) => listEvidenceInForce(family, organizationId as string, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    enabled: !!organizationId,
    retry: false,
  });
  if (!organizationId) return <Alert severity="info" role="status">Choose a school first.</Alert>;
  const rows = list.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <TextField select label="Evidence" value={family} sx={{ maxWidth: 320 }}
        onChange={(e) => setFamily(e.target.value as EvidenceFamilyKey)}>
        {EVIDENCE_FAMILIES.map((f) => <MenuItem key={f.key} value={f.key}>{f.label}</MenuItem>)}
      </TextField>
      <PendingSubmissions key={family} family={family} organizationId={organizationId} />
      <Typography variant="h6" component="h3">In force</Typography>
      {list.isLoading && <CircularProgress aria-label="Loading evidence" />}
      {list.error && <FailureAlert error={list.error} onRetry={() => void list.refetch()} />}
      {!list.error && list.data && rows.length === 0 && <Typography>No evidence is in force.</Typography>}
      {rows.map((row) => (
        <Typography key={row.subject_key}>
          {row.subject_key}: version {row.version}, {row.state === 'AVAILABLE' ? 'available' : 'withheld'},
          {' '}as of {row.as_of.slice(0, 10)}, expires {row.expires_at.slice(0, 10)}
        </Typography>
      ))}
      {list.hasNextPage && (
        <Button onClick={() => void list.fetchNextPage()} disabled={list.isFetchingNextPage} sx={{ minHeight: 48 }}>
          Load more
        </Button>
      )}
    </Box>
  );
}
