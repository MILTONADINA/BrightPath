import { useState } from 'react';
import { Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';
import {
  useFacilityWorkOrders,
  type FacilityWorkOrder,
  type WorkOrderSiteSafety,
} from '@/hooks/useSecurityOperations';
import { SECURITY_OPS_UI_COPY, formatSecurityOpsTime } from './security-ops-shared';
import {
  SecurityOpsEmpty,
  SecurityOpsLoadMore,
  SecurityOpsLoading,
  SecurityOpsPage,
  SecurityOpsRefusal,
} from './SecurityOpsStates';
import { SecurityWorkOrderCreateForm } from './SecurityWorkOrderCreateForm';
import { SecurityWorkOrderAssign, SecurityWorkOrderClose } from './SecurityWorkOrderActions';

/**
 * US-33.4 Work orders (facilities authority).
 *
 * Status and site safety are separate facts: closing an order with its
 * configured evidence never reads as a safety statement. Safety text appears
 * only from the server's separately recorded safety decision (FR-002).
 */
export const WORK_ORDER_STATUS_COPY: Record<string, string> = {
  open: 'Open',
  assigned: 'Assigned',
  completed: 'Closed with evidence',
};

export const SITE_SAFETY_COPY: Record<WorkOrderSiteSafety, string> = {
  not_decided: SECURITY_OPS_UI_COPY.siteSafetyNotDecided,
  decided_safe: 'The safety authority recorded its own decision: safe to use.',
  decided_not_safe: 'The safety authority recorded its own decision: not safe to use.',
};

export function workOrderStatusLabel(status: string): string {
  return WORK_ORDER_STATUS_COPY[status] ?? 'Status not recognised';
}

function WorkOrderRow({ order }: { order: FacilityWorkOrder }) {
  const [expanded, setExpanded] = useState(false);
  const safety = SITE_SAFETY_COPY[order.site_safety] ?? SITE_SAFETY_COPY.not_decided;
  const canAssign = order.status === 'open' || order.status === 'assigned';
  const canClose = order.status === 'assigned';
  return (
    <Paper component="li" variant="outlined" sx={{ p: 2, listStyle: 'none' }}>
      <Stack direction="row" spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <Box sx={{ flex: '1 1 260px', minWidth: 0 }}>
          <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{order.title}</Typography>
          <Typography variant="body2" color="text.secondary">
            {order.type_code} - {order.location_label}
          </Typography>
          <Typography variant="caption" color="text.secondary" component="p">
            Recorded {formatSecurityOpsTime(order.created_at)}
            {order.completed_at ? ` - closed ${formatSecurityOpsTime(order.completed_at)}` : ''}
            {order.linked_security_incident_id ? ' - linked to a security report (information only)' : ''}
          </Typography>
          <Typography variant="body2" sx={{ mt: 0.5 }} data-testid="work-order-safety">
            {safety}
          </Typography>
        </Box>
        <Chip label={workOrderStatusLabel(order.status)} variant="outlined" data-testid="work-order-status" />
        {(canAssign || canClose) && (
          <Button variant="outlined" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded} sx={{ minHeight: 48 }}>
            {expanded ? 'Hide actions' : 'Actions'}
          </Button>
        )}
      </Stack>
      {expanded && canAssign && <SecurityWorkOrderAssign order={order} />}
      {expanded && canClose && <SecurityWorkOrderClose order={order} />}
    </Paper>
  );
}

export default function SecurityWorkOrders() {
  const list = useFacilityWorkOrders();
  const orders = list.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <SecurityOpsPage
      title="Work orders"
      description="Facilities work orders. A security report never grants maintenance access."
      errors={[list.error]}
    >
      <SecurityWorkOrderCreateForm />
      <Typography component="h2" variant="h6" sx={{ mt: 3 }}>
        Recorded work orders
      </Typography>
      {list.isLoading ? (
        <SecurityOpsLoading label="Loading work orders" />
      ) : list.error ? (
        <SecurityOpsRefusal title="Could not load" error={list.error} onRetry={() => void list.refetch()} />
      ) : orders.length === 0 ? (
        <SecurityOpsEmpty text={SECURITY_OPS_UI_COPY.noWorkOrders} />
      ) : (
        <Stack component="ul" spacing={1} sx={{ p: 0, m: 0 }}>
          {orders.map((o) => (
            <WorkOrderRow key={o.id} order={o} />
          ))}
        </Stack>
      )}
      <SecurityOpsLoadMore
        hasMore={!!list.hasNextPage}
        loading={list.isFetchingNextPage}
        onMore={() => void list.fetchNextPage()}
      />
    </SecurityOpsPage>
  );
}
