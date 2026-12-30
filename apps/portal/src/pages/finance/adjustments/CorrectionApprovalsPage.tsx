/**
 * Feature 18 FR-007 / FR-019 / US-18.2: the approver's screen. Lists the
 * corrections waiting for approval in the caller's school, opens one prepared
 * by someone else and approves or refuses it through the existing approve
 * call. Each decision send carries an in-memory intent id; a retry of the same
 * decision reuses it, a different decision or correction gets a fresh one.
 *
 * Online-only (FR-006): nothing is cached, stored or queued. States: loading,
 * empty, error with request id, offline, denied, refused for lack of remaining
 * value (headroom), conflict, and the decided result.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { decideCorrection, getCorrection, listCorrections } from '@/lib/api/financial/finance-adjustments/client';
import { offlineFailure, type FinanceAdjustmentsFailure } from '@/lib/api/financial/finance-adjustments/errors';
import { IntentLedger } from '@/lib/api/financial/finance-adjustments/intent';
import type {
  CorrectionDetail,
  CorrectionListPage,
  DecideCorrectionInput,
} from '@/lib/api/financial/finance-adjustments/types';
import { AdjustmentsPageShell, FailureNotice, LoadingState, StatusLabel } from './components/AdjustmentsStatus';
import { isHeadroomRefusal } from './components/failure-text-helper';
import { PendingCorrectionsList } from './components/approvals/PendingCorrectionsList';
import { CorrectionReviewPanel } from './components/approvals/CorrectionReviewPanel';
import { APPROVALS_PAGE_SIZE, decisionRequestKey, needsReload } from './components/approvals/approval-view-helper';

const CORRECTIONS_PATH = '/finance/adjustments/corrections';

function FailureBlock({ failure, onReload }: { failure: FinanceAdjustmentsFailure; onReload?: () => void }) {
  return (
    <Box>
      {isHeadroomRefusal(failure) ? (
        <StatusLabel tone="stopped" label="Refused: not enough remaining value" />
      ) : failure.kind === 'conflict' ? (
        <StatusLabel tone="unknown" label="Conflict" />
      ) : null}
      <FailureNotice failure={failure} />
      {onReload ? (
        <Button variant="outlined" onClick={onReload} sx={{ minHeight: 48 }}>
          Load this correction again
        </Button>
      ) : null}
    </Box>
  );
}

export default function CorrectionApprovalsPage() {
  const online = useOnlineStatus();
  const leave = useGuardedLeave();
  const decideLedger = useRef(new IntentLedger());
  const [cursors, setCursors] = useState<Array<string | undefined>>([undefined]);
  const [page, setPage] = useState<CorrectionListPage | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [listFailure, setListFailure] = useState<FinanceAdjustmentsFailure | null>(null);
  const [detail, setDetail] = useState<CorrectionDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailFailure, setDetailFailure] = useState<FinanceAdjustmentsFailure | null>(null);
  const [pending, setPending] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const after = cursors[cursors.length - 1];

  const loadList = useCallback(async (cursor: string | undefined) => {
    if (!navigator.onLine) return setListFailure(offlineFailure());
    setLoadingList(true);
    setListFailure(null);
    const result = await listCorrections({ status: 'pending_approval', after: cursor, limit: APPROVALS_PAGE_SIZE });
    setLoadingList(false);
    if (result.ok) setPage(result.value);
    else {
      setPage(null);
      setListFailure(result.failure);
    }
  }, []);

  useEffect(() => {
    void loadList(after);
  }, [after, loadList]);

  const open = async (id: string) => {
    if (!online) return setDetailFailure(offlineFailure());
    decideLedger.current.clear();
    setAnnouncement('');
    setLoadingDetail(true);
    setDetailFailure(null);
    setDetail(null);
    const result = await getCorrection(id);
    setLoadingDetail(false);
    if (result.ok) setDetail(result.value);
    else setDetailFailure(result.failure);
  };

  const decide = async (input: DecideCorrectionInput) => {
    if (!detail || pending) return;
    if (!online) return setDetailFailure(offlineFailure());
    setPending(true);
    setDetailFailure(null);
    const intentId = decideLedger.current.intentFor(decisionRequestKey(detail.id, input.decision, input.note));
    const result = await decideCorrection(detail.id, input, intentId);
    setPending(false);
    if (!result.ok) return setDetailFailure(result.failure);
    decideLedger.current.clear();
    const decided = result.value;
    // Entries exist only for an approved correction; the decision fact is re-read.
    setDetail({ ...detail, ...decided, entries: decided.state === 'approved' ? decided.entries : [] });
    setAnnouncement(decided.state === 'approved' ? 'The correction was approved.' : 'The correction was refused.');
    const fresh = await getCorrection(detail.id);
    if (fresh.ok) setDetail({ ...fresh.value, replayed: decided.replayed });
    void loadList(after);
  };

  const back = () => {
    setDetail(null);
    setDetailFailure(null);
    decideLedger.current.clear();
    document.getElementById('approvals-list-title')?.focus();
  };

  const showList = !detail && !loadingDetail;

  return (
    <AdjustmentsPageShell
      id="correction-approvals-title"
      title="Approve corrections"
      description="Review corrections prepared by someone else in your school and approve or refuse them. You cannot decide a correction you prepared. The original payment is never changed."
      online={online}
    >
      <Link href={CORRECTIONS_PATH} sx={{ display: 'inline-block', py: 1.5 }}>
        Prepare a new correction
      </Link>
      <Box role="status" aria-live="polite" sx={{ my: 1 }}>
        {announcement}
      </Box>
      {detailFailure ? (
        <FailureBlock
          failure={detailFailure}
          onReload={detail && needsReload(detailFailure) ? () => { void leave(() => open(detail.id)); } : undefined}
        />
      ) : null}
      {loadingDetail ? <LoadingState label="Loading the correction." /> : null}
      {detail ? (
        <CorrectionReviewPanel
          detail={detail}
          pending={pending}
          online={online}
          retry={detailFailure?.kind === 'indeterminate'}
          onDecide={(input) => { void decide(input); }}
          onBack={back}
        />
      ) : null}
      {showList && listFailure ? <FailureBlock failure={listFailure} /> : null}
      {showList && !listFailure ? (
        <PendingCorrectionsList
          page={page}
          loading={loadingList}
          online={online}
          isFirstPage={cursors.length === 1}
          onOpen={(id) => void open(id)}
          onNextPage={() => {
            const next = page?.next_cursor;
            if (next) setCursors((prev) => [...prev, next]);
          }}
          onFirstPage={() => setCursors([undefined])}
          onReload={() => void loadList(after)}
        />
      ) : null}
      {showList && listFailure ? (
        <Button variant="outlined" onClick={() => void loadList(after)} disabled={!online} sx={{ minHeight: 48 }}>
          Load the list again
        </Button>
      ) : null}
    </AdjustmentsPageShell>
  );
}
