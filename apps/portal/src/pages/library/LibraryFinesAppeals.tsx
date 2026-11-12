/**
 * FR-006 Fines and appeals view (features/feature-23-library.md, Screen
 * Requirements): the obligation returned by an assessment with its currency and
 * policy version, an appeal form, and the decision (reversal) history, with the
 * empty, appealed and corrected states plus loading, partial, error with
 * request id, offline, denied, conflict and success.
 *
 * Fines are separate obligations and never block a return or an educational
 * record (BLUEPRINT 5.2). Amounts are shown per fine in their own currency and
 * are never added together.
 *
 * OPEN QUESTION (FR-006): no GET route lists obligations or appeals, so the view
 * shows only what was returned to this screen in this session, and the
 * remaining headroom is not part of any response.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { FineAssessPanel } from '@/components/library/FineAssessPanel';
import { DecideAppealPanel, FileAppealPanel } from '@/components/library/FineAppealPanels';
import { FineHistoryList, type FineHistoryEntry } from '@/components/library/FineHistoryList';
import {
  LibraryNote,
  LibraryNotAvailable,
  LibraryOfflineBanner,
  LibraryOutcome,
} from '@/components/library/LibraryViewStates';

function entryKey(entry: FineHistoryEntry): string {
  return `${entry.kind}-${entry.kind === 'assessed' ? entry.fine.id : entry.appeal.id}`;
}

function successText(entry: FineHistoryEntry): string {
  if (entry.kind === 'assessed') return 'The fine was assessed under the school policy.';
  if (entry.kind === 'appealed') return 'The appeal was filed. The fine is now disputed.';
  return entry.appeal.status === 'reversed' ? 'The appeal was decided. The fine was reversed.' : 'The appeal was decided. The fine was upheld.';
}

export default function LibraryFinesAppeals() {
  const online = useOnlineStatus();
  const [entries, setEntries] = useState<FineHistoryEntry[]>([]);
  const [last, setLast] = useState<FineHistoryEntry | null>(null);
  const [fineId, setFineId] = useState<string | null>(null);
  const [appealId, setAppealId] = useState<string | null>(null);
  const add = (entry: FineHistoryEntry) => {
    setEntries((list) => [entry, ...list.filter((e) => entryKey(e) !== entryKey(entry))]);
    setLast(entry);
  };

  return (
    <Box component="section" aria-labelledby="library-fines-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="library-fines-heading" component="h1" variant="h5">
        Fines and appeals
      </Typography>
      {!online && <LibraryOfflineBanner />}
      <LibraryNote>A fine never stops a return. It is a separate amount the borrower owes.</LibraryNote>
      {last && <LibraryOutcome tone="success" title="Saved">{successText(last)}</LibraryOutcome>}

      <FineAssessPanel onFine={(fine) => add({ kind: 'assessed', fine })} />
      <Divider />
      <FileAppealPanel fineId={fineId} onAppeal={(appeal) => add({ kind: 'appealed', appeal })} />
      <Divider />
      <DecideAppealPanel appealId={appealId} onDecision={(appeal) => add({ kind: 'decided', appeal })} />
      <Divider />

      <Box component="section" aria-labelledby="fine-history-heading" sx={{ display: 'grid', gap: 1.5 }}>
        <Typography id="fine-history-heading" component="h2" variant="h6">
          History
        </Typography>
        <FineHistoryList entries={entries} onAppeal={setFineId} onDecide={setAppealId} />
        {entries.length > 0 && <LibraryNote>This list shows only the fines and appeals handled on this screen.</LibraryNote>}
        <LibraryNotAvailable title="The list of fines is not available yet">
          Earlier fines, appeals and reversals cannot be listed on this screen yet.
        </LibraryNotAvailable>
      </Box>
    </Box>
  );
}
