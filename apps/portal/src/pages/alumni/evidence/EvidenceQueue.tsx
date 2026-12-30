import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import {
  listPendingSubmissions,
  listVerifiedReceipts,
  publishEvidenceSubmission,
  submitEvidenceReceipt,
  type EvidenceFamilyKey,
} from '@/lib/api/alumni-evidence';
import { FailureAlert } from '../FailureAlert';
import { WRITE_FAILED } from '../readError.helpers';
import { useOwnWrite } from '../self/useOwnWrite';
import { QueueSection } from './QueueSection';

const ROW = { display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' } as const;

/** J177-J179: submit a verified receipt; publish another person's submission. */
export function EvidenceQueue({ family, organizationId, userId }: {
  family: EvidenceFamilyKey;
  organizationId: string;
  userId?: string;
}) {
  const client = useQueryClient();
  const paged = {
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p: { next_cursor: string | null }) => p.next_cursor ?? undefined,
    retry: false,
  };
  const receipts = useInfiniteQuery({
    ...paged,
    queryKey: ['alumni', 'evidence', 'receipts', family, organizationId],
    queryFn: ({ pageParam }) => listVerifiedReceipts(family, organizationId, pageParam),
  });
  const pending = useInfiniteQuery({
    ...paged,
    queryKey: ['alumni', 'evidence', 'pending', family, organizationId],
    queryFn: ({ pageParam }) => listPendingSubmissions(family, organizationId, pageParam),
  });
  const write = useOwnWrite(() => void client.invalidateQueries({ queryKey: ['alumni', 'evidence'] }));
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {write.error != null && <FailureAlert error={write.error} fallback={WRITE_FAILED} />}
      <QueueSection
        title="Verified receipts"
        none="No verified receipt to submit."
        list={receipts}
        row={(receipt) => (
          <Box key={receipt.receipt_id} sx={ROW}>
            <Typography>
              {receipt.reason}, as of {receipt.snapshot_at.slice(0, 10)}, expires {receipt.expires_at.slice(0, 10)}
              {receipt.submitted ? ': submitted' : ''}
            </Typography>
            {!receipt.submitted && (
              <Button variant="outlined" disabled={write.busy} sx={{ minHeight: 48 }}
                onClick={() => void write.run((id) => submitEvidenceReceipt(family, organizationId, receipt.receipt_id, id))}>
                Submit for review
              </Button>
            )}
          </Box>
        )}
      />
      <QueueSection
        title="Awaiting publication"
        none="Nothing is waiting for publication."
        list={pending}
        row={(item) => (
          <Box key={item.submission_id} sx={ROW}>
            <Typography>
              {item.subject_key}: {item.reason}, expires {item.expires_at.slice(0, 10)}
              {item.submitted_by === userId ? ': yours, another approver publishes it' : ''}
            </Typography>
            {item.submitted_by !== userId && (
              <Button variant="contained" disabled={write.busy} sx={{ minHeight: 48 }}
                onClick={() => void write.run((id) => publishEvidenceSubmission(family, organizationId, item.submission_id, id))}>
                Publish
              </Button>
            )}
          </Box>
        )}
      />
    </Box>
  );
}
