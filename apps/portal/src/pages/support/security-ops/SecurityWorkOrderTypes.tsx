/**
 * Feature 33 AC-J132-2: the school's published work-order type versions.
 * Publishing stays refused: no appointment source for FR-016 is decided.
 */
import { Alert, Paper, Stack, Typography } from '@mui/material';
import { useWorkOrderTypes } from '@/hooks/useSecurityFacilities';
import { formatSecurityOpsTime } from './security-ops-shared';
import {
  SecurityOpsEmpty,
  SecurityOpsLoadMore,
  SecurityOpsLoading,
  SecurityOpsPage,
  SecurityOpsRefusal,
} from './SecurityOpsStates';

export default function SecurityWorkOrderTypes() {
  const list = useWorkOrderTypes();
  const types = list.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <SecurityOpsPage
      title="Work-order types"
      description="The published types of work order and the completion evidence each one needs."
      errors={[list.error]}
    >
      <Alert severity="info" role="note" sx={{ my: 2 }} data-testid="publishing-unavailable">
        Publishing a work-order type is not available. It is not yet decided who appoints the person
        who may publish, up to what authority and for how long.
      </Alert>
      {list.isLoading ? (
        <SecurityOpsLoading label="Loading work-order types" />
      ) : list.error && types.length === 0 ? (
        <SecurityOpsRefusal load error={list.error} onRetry={() => void list.refetch()} />
      ) : types.length === 0 ? (
        <SecurityOpsEmpty text="No work-order types have been published." />
      ) : (
        <Stack component="ul" spacing={1} sx={{ p: 0, m: 0 }}>
          {types.map((type) => (
            <Paper component="li" key={type.id} variant="outlined" sx={{ p: 2, listStyle: 'none' }}>
              <Typography sx={{ fontWeight: 600 }}>
                {type.type_code}, version {type.version}
              </Typography>
              <Typography variant="body2">
                Completion evidence: {type.required_evidence_kinds.join(', ')}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Published {formatSecurityOpsTime(type.created_at)}
              </Typography>
            </Paper>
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
    </SecurityOpsPage>
  );
}
