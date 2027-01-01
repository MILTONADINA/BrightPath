/** Feature 49 FR-019: the first person enters a receipt and later submits it. */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useContentIntent } from './useContentIntent';
import {
  enterReceipt,
  fetchMeasures,
  submitReceipt,
  type EvidenceReceipt,
  type ReceiptFamily,
  type ReceiptReason,
} from '@/lib/api/alumni-evidence-receipts';
import { ReceiptList } from './ReceiptList';
import { FAMILY_LABEL, receiptsKey } from './receipt-model';
import { ActionFailure } from './ActionFailure';

const REASONS: Record<ReceiptReason, string> = {
  FIRST_RECORD: 'First record',
  REFRESH: 'Newer records',
  CORRECTION: 'Correction of an earlier figure',
};

function Workspace({ school }: { school: string }) {
  const [family, setFamily] = useState<ReceiptFamily>('METRIC_VALUES');
  const [measure, setMeasure] = useState('');
  const [reason, setReason] = useState<ReceiptReason>('FIRST_RECORD');
  const measures = useInfiniteQuery({
    queryKey: ['alumni-receipt-measures', school],
    queryFn: ({ pageParam }) => fetchMeasures(school, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });
  const enter = useContentIntent<Parameters<typeof enterReceipt>[0]>(
    'enter',
    enterReceipt,
    receiptsKey(school)
  );
  const submit = useContentIntent<{ school: string; receipt: EvidenceReceipt }>(
    'submit',
    (v, intent) => submitReceipt(v.school, v.receipt, intent),
    receiptsKey(school)
  );
  const options = measures.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <Stack spacing={2}>
      {measures.isError && <Alert severity="error">The measures could not be loaded.</Alert>}
      {measures.isSuccess && options.length === 0 && (
        <Alert severity="info">Activate a measure before entering a receipt.</Alert>
      )}
      <Stack spacing={2} sx={{ maxWidth: 560 }}>
        <TextField
          select
          label="Figure"
          value={family}
          onChange={(e) => setFamily(e.target.value as ReceiptFamily)}
        >
          {Object.entries(FAMILY_LABEL).map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Governing measure"
          value={measure}
          onChange={(e) => setMeasure(e.target.value)}
        >
          {options.map((row) => (
            <MenuItem key={row.id} value={row.id}>
              {row.name}
            </MenuItem>
          ))}
        </TextField>
        {measures.hasNextPage && (
          <Button onClick={() => void measures.fetchNextPage()}>More measures</Button>
        )}
        <TextField
          select
          label="Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value as ReceiptReason)}
        >
          {Object.entries(REASONS).map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <Button
          variant="contained"
          disabled={!measure || enter.isPending}
          onClick={() =>
            enter.mutate({
              organization_id: school,
              family,
              definition_id: measure,
              reason_code: reason,
            })
          }
        >
          Enter from school records
        </Button>
        <ActionFailure error={enter.error} />
      </Stack>
      <ActionFailure error={submit.error} />
      <ReceiptList
        school={school}
        actions={(receipt) =>
          receipt.status === 'VERIFIED' && (
            <Button disabled={submit.isPending} onClick={() => submit.mutate({ school, receipt })}>
              Submit for publication
            </Button>
          )
        }
      />
    </Stack>
  );
}

export default function EnterReceiptPage() {
  const school = useAuth().getCurrentOrganizationId();
  return (
    <Stack component="main" spacing={2} sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1">
        Enter outcome receipts
      </Typography>
      {school ? (
        <Workspace key={school} school={school} />
      ) : (
        <Alert severity="info">No school is selected for this account.</Alert>
      )}
    </Stack>
  );
}
