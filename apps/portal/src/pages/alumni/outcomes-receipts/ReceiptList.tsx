/** The school's receipts, a page at a time, with the action each state allows. */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery } from '@tanstack/react-query';
import { fetchReceipts, type EvidenceReceipt } from '@/lib/api/alumni-evidence-receipts';
import { FAMILY_LABEL, STATUS_LABEL, receiptsKey } from './receipt-model';

function describe(receipt: EvidenceReceipt): string {
  const withheld =
    receipt.publication_state === 'WITHHELD' ? ', figures withheld (group too small)' : '';
  return `${STATUS_LABEL[receipt.status]}${withheld}. Records read ${new Date(receipt.snapshot_at).toLocaleString()}.`;
}

export function ReceiptList({
  school,
  actions,
}: {
  school: string;
  actions: (receipt: EvidenceReceipt) => ReactNode;
}) {
  const receipts = useInfiniteQuery({
    queryKey: receiptsKey(school),
    queryFn: ({ pageParam }) => fetchReceipts(school, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });
  if (receipts.isPending) return <Skeleton aria-label="Loading receipts" height={80} />;
  if (receipts.isError) return <Alert severity="error">The receipts could not be loaded.</Alert>;
  const rows = receipts.data.pages.flatMap((page) => page.data);
  return (
    <>
      {rows.length === 0 && <Typography>No receipt has been entered yet.</Typography>}
      <List>
        {rows.map((receipt) => (
          <ListItem key={receipt.id} disableGutters sx={{ flexWrap: 'wrap', gap: 1 }}>
            <ListItemText
              primary={`${FAMILY_LABEL[receipt.family]}: ${receipt.measure_name}`}
              secondary={describe(receipt)}
            />
            {actions(receipt)}
          </ListItem>
        ))}
      </List>
      {receipts.hasNextPage && (
        <Button onClick={() => void receipts.fetchNextPage()}>More receipts</Button>
      )}
    </>
  );
}
