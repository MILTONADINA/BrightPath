/**
 * US-74.1 submissions and their receipt chains. Each receipt row reads
 * Accepted / Rejected / Correction needed as text plus an icon (never colour
 * alone); a correction opens a pre-filled NEW submission. "Submitted" is shown
 * only when the latest receipt is an acceptance.
 */
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Box, Button, Chip, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material';
import { visuallyHidden } from '@mui/utils';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import EditNoteIcon from '@mui/icons-material/EditNote';
import {
  getExchangeSubmission, listExchangeSubmissions, toExchangeProblem,
  type ExchangeCorrection, type ExchangeReceipt, type ReceiptKind,
} from '@/lib/api/provider-data-exchange';
import { ExchangeEmpty, ExchangeLoading, ExchangeProblemAlert } from './ExchangeStates';
import { CorrectionDialog } from './CorrectionDialog';
import { RECEIPT_LABEL, correctionLine, formatSnapshotTime, purposeLabel, submissionStatusLabel } from './exchange-copy';

const RECEIPT_ICON: Record<ReceiptKind, JSX.Element> = {
  accepted: <CheckCircleIcon fontSize="small" aria-hidden />,
  rejected: <CancelIcon fontSize="small" aria-hidden />,
  correction_required: <EditNoteIcon fontSize="small" aria-hidden />,
};

function ReceiptStatus({ kind }: { kind: ReceiptKind }) {
  return <Chip icon={RECEIPT_ICON[kind]} label={RECEIPT_LABEL[kind]} variant="outlined" size="small" />;
}

function SubmissionDetail({ id, isOnline }: { id: string; isOnline: boolean }) {
  const queryClient = useQueryClient();
  const [correcting, setCorrecting] = useState<ExchangeCorrection[] | null>(null);
  const detail = useQuery({ queryKey: ['exchange', 'submission', id], queryFn: () => getExchangeSubmission(id), enabled: isOnline });
  if (detail.isLoading) return <ExchangeLoading label="Loading receipts" />;
  if (detail.error) return <ExchangeProblemAlert problem={toExchangeProblem(detail.error)} />;
  const s = detail.data;
  if (!s) return null;
  const refusal = s.corrections ?? [];
  const openCorrection = (r: ExchangeReceipt | null) => setCorrecting(r ? r.corrections ?? [] : refusal);

  return (
    <Box component="section" aria-labelledby={`submission-${s.id}`} sx={{ mt: 2 }}>
      <Typography id={`submission-${s.id}`} variant="h6" component="h3">
        {s.connection} · version {s.schema_version} · {submissionStatusLabel(s)}
      </Typography>
      {s.status === 'refused' && (
        <Box sx={{ my: 1 }}>
          {refusal.map((c, i) => (<Typography key={`${c.field}-${i}`}>{correctionLine(c)}</Typography>))}
          <Button sx={{ mt: 1 }} onClick={() => openCorrection(null)} disabled={!isOnline}>Prepare a corrected submission</Button>
        </Box>
      )}
      {s.receipts.length === 0 ? (
        <ExchangeEmpty message="No receipts yet. Nothing has been accepted by the recipient." />
      ) : (
        <TableContainer>
          <Table size="small" aria-label="Receipt chain">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Received</TableCell>
                <TableCell scope="col">Status</TableCell>
                <TableCell scope="col">Reference</TableCell>
                <TableCell scope="col">Corrections</TableCell>
                <TableCell scope="col"><Box component="span" sx={visuallyHidden}>Actions</Box></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {s.receipts.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{formatSnapshotTime(r.received_at)}</TableCell>
                  <TableCell><ReceiptStatus kind={r.kind} /></TableCell>
                  <TableCell>{r.external_reference ?? '—'}</TableCell>
                  <TableCell>{(r.corrections ?? []).map(correctionLine).join('; ') || '—'}</TableCell>
                  <TableCell>
                    {r.kind !== 'accepted' && (
                      <Button size="small" disabled={!isOnline} onClick={() => openCorrection(r)}>Correct</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {correcting && (
        <CorrectionDialog
          original={s}
          corrections={correcting}
          isOnline={isOnline}
          onClose={() => setCorrecting(null)}
          onSubmitted={() => void queryClient.invalidateQueries({ queryKey: ['exchange'] })}
        />
      )}
    </Box>
  );
}

export function SubmissionReceipts({ isOnline }: { isOnline: boolean }) {
  const [selected, setSelected] = useState<string | null>(null);
  const list = useQuery({ queryKey: ['exchange', 'submissions'], queryFn: () => listExchangeSubmissions(), enabled: isOnline });
  if (list.isLoading) return <ExchangeLoading label="Loading submissions" />;
  if (list.error) return <ExchangeProblemAlert problem={toExchangeProblem(list.error)} />;
  const items = list.data?.items ?? [];
  if (items.length === 0) return <ExchangeEmpty message="No submissions yet" />;
  return (
    <Box>
      <TableContainer>
        <Table size="small" aria-label="Submissions">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Created</TableCell>
              <TableCell scope="col">Connection</TableCell>
              <TableCell scope="col">Purpose</TableCell>
              <TableCell scope="col">Status</TableCell>
              <TableCell scope="col"><Box component="span" sx={visuallyHidden}>Actions</Box></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((s) => (
              <TableRow key={s.id} selected={selected === s.id}>
                <TableCell>{formatSnapshotTime(s.created_at)}</TableCell>
                <TableCell>{s.connection} ({s.schema_version})</TableCell>
                <TableCell>{purposeLabel(s.purpose)}</TableCell>
                <TableCell>{s.status === 'sent' ? 'Sent — open to see receipts' : submissionStatusLabel(s)}</TableCell>
                <TableCell>
                  <Button size="small" aria-pressed={selected === s.id} onClick={() => setSelected(s.id)}>View receipts</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {selected && <SubmissionDetail id={selected} isOnline={isOnline} />}
    </Box>
  );
}
