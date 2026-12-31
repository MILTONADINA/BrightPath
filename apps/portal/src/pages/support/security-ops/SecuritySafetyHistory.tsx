/** Feature 33 AC-J133-2: the decision history of the picked work order. */
import { Paper, Stack, Typography } from '@mui/material';
import { useSafetyDecisions, type SafetyDecision } from '@/hooks/useSecurityFacilities';
import { SecuritySafetyDecisionForm } from './SecuritySafetyDecisionForm';
import { SECURITY_OPS_UI_COPY, formatSecurityOpsTime } from './security-ops-shared';
import {
  SecurityOpsEmpty,
  SecurityOpsLoadMore,
  SecurityOpsLoading,
  SecurityOpsRefusal,
} from './SecurityOpsStates';
import { SITE_SAFETY_COPY } from './SecurityWorkOrders.helpers';

const DECISION_COPY: Record<SafetyDecision['decision'], string> = {
  site_safe: SITE_SAFETY_COPY.decided_safe,
  not_safe: SITE_SAFETY_COPY.decided_not_safe,
};

export function SecuritySafetyHistory({ orderId, title }: { orderId: string; title: string }) {
  const history = useSafetyDecisions(orderId);
  const rows = history.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <section aria-label={`Safety decisions for ${title}`}>
      <Typography component="h2" variant="h6" sx={{ mt: 3 }}>
        Safety decisions for {title}
      </Typography>
      {history.isLoading ? (
        <SecurityOpsLoading label="Loading safety decisions" />
      ) : history.error && rows.length === 0 ? (
        <SecurityOpsRefusal load error={history.error} onRetry={() => void history.refetch()} />
      ) : rows.length === 0 ? (
        <SecurityOpsEmpty text={SECURITY_OPS_UI_COPY.siteSafetyNotDecided} />
      ) : (
        <Stack component="ol" spacing={1} sx={{ p: 0, m: 0 }}>
          {rows.map((row) => (
            <Paper component="li" key={row.id} variant="outlined" sx={{ p: 2, listStyle: 'none' }}>
              <Typography>{DECISION_COPY[row.decision] ?? 'Decision not recognised'}</Typography>
              <Typography variant="caption" color="text.secondary">
                Recorded {formatSecurityOpsTime(row.recorded_at)}
              </Typography>
            </Paper>
          ))}
        </Stack>
      )}
      {history.data && !history.error && (
        <SecuritySafetyDecisionForm orderId={orderId} latestId={rows[0]?.id} />
      )}
      {history.isFetchNextPageError && (
        <SecurityOpsRefusal
          load
          error={history.error}
          onRetry={() => void history.fetchNextPage()}
        />
      )}
      <SecurityOpsLoadMore
        hasMore={!!history.hasNextPage}
        loading={history.isFetchingNextPage}
        onMore={() => void history.fetchNextPage()}
      />
    </section>
  );
}
