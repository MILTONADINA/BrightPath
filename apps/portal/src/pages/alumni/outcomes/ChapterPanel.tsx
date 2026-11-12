/**
 * FR-006 / US-49.3 regional chapters. A chapter card reads "Not active" until
 * it is separately approved; even approved, it makes no implementation claim
 * and lists no members (members are never inferred from a projection). Create
 * and approve forms are offered to administrators only (presentation; the
 * backend enforces the capability). Keyset list, at most 100 per page.
 */
import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  approveAlumniChapter, classifyAlumniOutcomesError, listAlumniChapters, newIntentId,
  type AlumniChapter,
} from '@/lib/api/alumni-outcomes';
import { ChapterCreateForm } from './ChapterCreateForm';
import { OutcomeErrorNotice, OutcomeStateNotice } from './OutcomeStates';

const APPROVE_FAILURE: Record<string, string> = {
  APPROVAL_REQUIRED: 'A chapter must be approved by someone other than its creator.',
  CONFLICT: 'The chapter changed. Reload and try again.',
  DENIED: 'Your role cannot approve chapters.',
  DISABLED: 'Chapter approval is not available in this release.',
  OFFLINE: 'You are offline. Nothing was sent and nothing is saved locally.',
};

function ChapterCard({ orgId, chapter, isAdmin }: { orgId: string; chapter: AlumniChapter; isAdmin: boolean }) {
  const qc = useQueryClient();
  const [approvalRef, setApprovalRef] = useState('');
  const key = useRef<string | null>(null);
  const approve = useMutation({
    mutationFn: () => {
      key.current ??= newIntentId();
      return approveAlumniChapter(orgId, chapter.id, key.current, approvalRef.trim());
    },
    onSuccess: () => {
      key.current = null;
      void qc.invalidateQueries({ queryKey: ['alumni-outcomes', 'chapters', orgId] });
    },
  });
  const approved = chapter.state === 'APPROVED' && chapter.implementation === 'APPROVED_NO_IMPLEMENTATION_CLAIM';
  const failure = approve.error ? classifyAlumniOutcomesError(approve.error).kind : null;
  return (
    <Card variant="outlined" data-testid="alumni-chapter-card" data-state={approved ? 'approved' : 'not-active'}>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, alignItems: 'center' }}>
          <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>{chapter.name}</Typography>
          <Chip size="small" label={approved ? 'Approved' : 'Not active'} color={approved ? 'success' : 'default'} />
        </Box>
        <Typography variant="body2">
          {chapter.region_level === 'COUNTRY' ? 'Country' : 'Region'} {chapter.region_code}
          {chapter.international ? ' (international)' : ''}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {approved
            ? 'Approved. Members join only with their own consent; none are inferred, and no activity is claimed.'
            : 'Not active: awaiting separate approval. No members are inferred.'}
        </Typography>
        {isAdmin && !approved && (
          <Box component="form" aria-label={`Approve ${chapter.name}`} sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}
            onSubmit={(e) => { e.preventDefault(); if (approvalRef.trim()) approve.mutate(); }}>
            <TextField size="small" label="Approval record reference" required value={approvalRef}
              inputProps={{ maxLength: 200 }}
              onChange={(e) => { setApprovalRef(e.target.value); key.current = null; }} />
            <Button type="submit" variant="outlined" disabled={approve.isPending || !approvalRef.trim()} sx={{ minHeight: 40 }}>
              {approve.isPending ? 'Approving…' : 'Approve chapter'}
            </Button>
          </Box>
        )}
        {failure && (
          <Alert severity="error" role="alert">
            {APPROVE_FAILURE[failure] ?? 'Approval was not confirmed. Retry; the same request will be replayed.'}
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}

export function ChapterPanel({ orgId, isAdmin, isOnline }: { orgId: string; isAdmin: boolean; isOnline: boolean }) {
  const [showCreate, setShowCreate] = useState(false);
  const query = useInfiniteQuery({
    queryKey: ['alumni-outcomes', 'chapters', orgId],
    queryFn: ({ pageParam }) => listAlumniChapters(orgId, pageParam, 25),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
    enabled: isOnline,
    retry: false,
  });
  const chapters = query.data?.pages.flatMap((p) => p.data) ?? [];

  let list: JSX.Element;
  if (!isOnline) list = <OutcomeStateNotice state="offline" label="chapters" />;
  else if (query.isPending) list = <OutcomeStateNotice state="loading" label="chapters" />;
  else if (query.isError) list = <OutcomeErrorNotice error={query.error} label="chapters" onRetry={() => void query.refetch()} />;
  else if (chapters.length === 0) list = <OutcomeStateNotice state="empty" label="chapters" />;
  else list = (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' } }}>
      {chapters.map((c) => <ChapterCard key={c.id} orgId={orgId} chapter={c} isAdmin={isAdmin} />)}
    </Box>
  );

  return (
    <Box component="section" aria-labelledby="alumni-chapters-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography id="alumni-chapters-heading" component="h2" variant="h6">Regional chapters</Typography>
        {isAdmin && isOnline && (
          <Button variant="outlined" onClick={() => setShowCreate((v) => !v)} aria-expanded={showCreate} sx={{ minHeight: 36 }}>
            {showCreate ? 'Close chapter form' : 'Propose a chapter'}
          </Button>
        )}
      </Box>
      {isAdmin && isOnline && showCreate && <ChapterCreateForm orgId={orgId} onCreated={() => setShowCreate(false)} />}
      {list}
      {query.hasNextPage && (
        <Box>
          <Button onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage} sx={{ minHeight: 36 }}>
            {query.isFetchingNextPage ? 'Loading…' : 'Load more chapters'}
          </Button>
        </Box>
      )}
    </Box>
  );
}
