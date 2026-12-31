/** Feature 33 AC-J133-2: pick a work order, read and record its safety decisions. */
import { useState } from 'react';
import { Button, Stack } from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import { useFacilityWorkOrders } from '@/hooks/useSecurityOperations';
import { SECURITY_OPS_UI_COPY } from './security-ops-shared';
import {
  SecurityOpsEmpty,
  SecurityOpsLoadMore,
  SecurityOpsLoading,
  SecurityOpsPage,
  SecurityOpsRefusal,
} from './SecurityOpsStates';
import { SecuritySafetyHistory } from './SecuritySafetyHistory';

export default function SecuritySiteSafety() {
  const list = useFacilityWorkOrders();
  const orders = list.data?.pages.flatMap((p) => p.data) ?? [];
  const [pickedId, setPickedId] = useState<string | null>(null);
  const picked = orders.find((order) => order.id === pickedId);
  return (
    <SecurityOpsPage
      title="Site safety"
      description="Safety decisions are separate from closing a work order."
      errors={[list.error]}
    >
      {list.isLoading ? (
        <SecurityOpsLoading label="Loading work orders" />
      ) : list.error && orders.length === 0 ? (
        <SecurityOpsRefusal load error={list.error} onRetry={() => void list.refetch()} />
      ) : orders.length === 0 ? (
        <SecurityOpsEmpty text={SECURITY_OPS_UI_COPY.noWorkOrders} />
      ) : (
        <Stack component="ul" spacing={1} sx={{ p: 0, m: 0, listStyle: 'none' }}>
          {orders.map((order) => (
            <li key={order.id}>
              <Button
                fullWidth
                variant={order.id === pickedId ? 'contained' : 'outlined'}
                aria-pressed={order.id === pickedId}
                startIcon={order.id === pickedId ? <CheckCircleOutlineIcon /> : undefined}
                onClick={() => setPickedId(order.id)}
                sx={{ minHeight: 48, justifyContent: 'flex-start', textTransform: 'none' }}
              >
                {order.title} - {order.location_label}
              </Button>
            </li>
          ))}
        </Stack>
      )}
      {list.isFetchNextPageError && (
        <SecurityOpsRefusal load error={list.error} onRetry={() => void list.fetchNextPage()} />
      )}
      <SecurityOpsLoadMore
        hasMore={!!list.hasNextPage}
        loading={list.isFetchingNextPage}
        onMore={() => void list.fetchNextPage()}
      />
      {picked && <SecuritySafetyHistory key={picked.id} orderId={picked.id} title={picked.title} />}
    </SecurityOpsPage>
  );
}
