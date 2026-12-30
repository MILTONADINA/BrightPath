/**
 * US-86.2 delivery status, kept separate from the notice (decision) state.
 * A denied delivery shows its reason code and a plain recovery step; the
 * message body is never shown (the backend returns only the wording key).
 * Refresh is manual: there is no automatic polling.
 */
import { useCallback, useEffect, useState } from 'react';
import { Button, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import {
  caseworkApi,
  type CaseworkNoticeDelivery,
  type CaseworkNoticeDeliveryPage,
} from '@/lib/api/tertiary-attendance-casework-api';
import {
  CaseworkEmpty,
  CaseworkError,
  CaseworkSkeleton,
  LiveRegion,
  StatusLabel,
  type StatusTone,
} from './CaseworkStates';
import { useCaseworkAction } from './CaseworkStates.helpers';
import { denialMessage, t } from './casework-messages';

const DELIVERY_TONE: Record<string, StatusTone> = {
  DELIVERED: 'ok', PENDING: 'pending', DENIED: 'denied', WITHDRAWN: 'info',
};
const DELIVERY_LABEL: Record<string, string> = {
  DELIVERED: 'Delivered', PENDING: 'Waiting to send', DENIED: 'Refused', WITHDRAWN: 'Stopped (withdrawn)',
};

export function DeliveryRow({ delivery }: { delivery: CaseworkNoticeDelivery }) {
  const denied = delivery.state === 'DENIED';
  return (
    <TableRow data-testid={`delivery-${delivery.id}`}>
      <TableCell>{delivery.channel}</TableCell>
      <TableCell>{delivery.audience}</TableCell>
      <TableCell>
        <StatusLabel
          tone={DELIVERY_TONE[delivery.state] ?? 'info'}
          label={t('notice.delivery.state', { state: DELIVERY_LABEL[delivery.state] ?? delivery.state })}
        />
      </TableCell>
      <TableCell>
        {denied ? (
          <Stack spacing={0.5}>
            <Typography variant="body2">{t('notice.delivery.reason', { code: delivery.denial_code ?? 'unknown' })}</Typography>
            <Typography variant="body2" data-testid={`delivery-recovery-${delivery.id}`}>
              {denialMessage(delivery.denial_code)}
            </Typography>
          </Stack>
        ) : (
          <Typography variant="body2" color="text.secondary">-</Typography>
        )}
      </TableCell>
      <TableCell>{delivery.attempted_at ? new Date(delivery.attempted_at).toLocaleString() : '-'}</TableCell>
    </TableRow>
  );
}

interface Props {
  noticeId: string;
  initial?: CaseworkNoticeDelivery[];
}

export function NoticeDeliveries({ noticeId, initial }: Props) {
  const action = useCaseworkAction<CaseworkNoticeDeliveryPage>();
  const [rows, setRows] = useState<CaseworkNoticeDelivery[]>(initial ?? []);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(Boolean(initial));

  const load = useCallback(async (next?: string) => {
    const page = await action.run(() => caseworkApi.noticeDeliveries(noticeId, { limit: 25, cursor: next }));
    if (page) {
      setRows((prev) => (next ? [...prev, ...page.data] : page.data));
      setCursor(page.meta.hasMore ? page.meta.nextCursor : null);
      setLoaded(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noticeId]);

  useEffect(() => {
    setRows(initial ?? []);
    setCursor(null);
    setLoaded(Boolean(initial));
    if (!initial) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noticeId]);

  if (!loaded && action.pending) return <CaseworkSkeleton />;
  if (action.error && rows.length === 0) return <CaseworkError error={action.error} />;

  return (
    <Stack spacing={1}>
      <LiveRegion>
        {rows.length === 0 ? (
          <CaseworkEmpty message={t('notice.deliveries.empty')} />
        ) : (
          <Table size="small" aria-label="Delivery attempts by channel">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Channel</TableCell>
                <TableCell scope="col">Recipient</TableCell>
                <TableCell scope="col">Delivery state</TableCell>
                <TableCell scope="col">Reason and next step</TableCell>
                <TableCell scope="col">Attempted</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((d) => <DeliveryRow key={d.id} delivery={d} />)}
            </TableBody>
          </Table>
        )}
      </LiveRegion>
      {action.error && rows.length > 0 && <CaseworkError error={action.error} />}
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" onClick={() => void load()} disabled={action.pending} sx={{ minHeight: 48 }}>
          {t('notice.deliveries.refresh')}
        </Button>
        {cursor && (
          <Button variant="text" onClick={() => void load(cursor)} disabled={action.pending} sx={{ minHeight: 48 }}>
            Show more
          </Button>
        )}
      </Stack>
    </Stack>
  );
}
