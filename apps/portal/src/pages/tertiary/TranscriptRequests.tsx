/**
 * Transcript Requests: the staff transcript request queue (feature 90, Screen
 * Requirements item 3; FR-014, FR-016..FR-020; US-90.8..US-90.10).
 *
 * Reads the bounded registrar queue from NestJS and renders one card per request. Every
 * effect (selection, labels, issuance, delivery, retrieval) is a backend call with an
 * intent id; nothing is queued offline. Role checks only hide controls; the backend
 * authorizes each operation and answers denied, conflict or not configured explicitly.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Pagination from '@mui/material/Pagination';
import { PageHeader } from '@/components/shared/PageHeader';
import { usePermissions } from '@/hooks/usePermissions';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useTranscriptQueue } from '@/hooks/useTranscriptIssuance';
import type { Role } from '@/lib/rbac/roles';
import { classifyTranscriptError } from './transcripts/transcript-errors';
import {
  TranscriptOnlineOnlyNotice,
  TranscriptQueueEmpty,
  TranscriptQueueSkeleton,
  TranscriptStateAlert,
} from './transcripts/TranscriptQueueStates';
import { TranscriptRequestCard, type TranscriptQueueAbilities } from './transcripts/TranscriptRequestCard';

const PAGE_SIZE = 10;

/** Mirrors the backend @Roles lists; presentation only. */
const PREPARER_ROLES: Role[] = ['admin', 'principal', 'registrar'] as Role[];
const ISSUER_ROLES: Role[] = ['admin', 'principal'] as Role[];
const RETRIEVER_ROLES: Role[] = ['admin', 'principal', 'exam_officer'] as Role[];

export default function TranscriptRequests() {
  const { hasAnyRole } = usePermissions();
  const isOnline = useOnlineStatus();
  const queue = useTranscriptQueue();
  const [page, setPage] = useState(1);

  const abilities: TranscriptQueueAbilities = {
    canPrepare: hasAnyRole(PREPARER_ROLES),
    canIssue: hasAnyRole(ISSUER_ROLES),
    canRetrieve: hasAnyRole(RETRIEVER_ROLES),
  };

  const requests = queue.data ?? [];
  const pageCount = Math.max(1, Math.ceil(requests.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const visible = requests.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  let body: React.ReactNode;
  if (queue.isLoading) {
    body = <TranscriptQueueSkeleton />;
  } else if (queue.isError) {
    body = <TranscriptStateAlert error={classifyTranscriptError(queue.error)} onRetry={() => void queue.refetch()} />;
  } else if (requests.length === 0) {
    body = <TranscriptQueueEmpty />;
  } else {
    body = (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }} aria-live="polite">
        {visible.map((request) => (
          <TranscriptRequestCard key={request.id} request={request} abilities={abilities} isOnline={isOnline} />
        ))}
        {pageCount > 1 && (
          <Pagination
            count={pageCount}
            page={current}
            onChange={(_, next) => setPage(next)}
            aria-label="Transcript request pages"
            sx={{ alignSelf: 'center' }}
          />
        )}
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, px: { xs: 2, md: 0 } }}>
      <PageHeader
        title="Transcript Requests"
        description="Review purpose, recipient and fee, then label, issue, deliver and retrieve transcripts"
      />
      <TranscriptOnlineOnlyNotice isOnline={isOnline} />
      {body}
    </Box>
  );
}
