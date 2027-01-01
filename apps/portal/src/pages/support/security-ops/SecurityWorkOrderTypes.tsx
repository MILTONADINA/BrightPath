/**
 * Feature 33 AC-J132-2, AC-J132-4: the school's published work-order type
 * versions, and drafting and publishing by two people (FR-017).
 */
import { Paper, Stack, Typography } from '@mui/material';
import { useWorkOrderTypes } from '@/hooks/useSecurityFacilities';
import { formatSecurityOpsTime } from './security-ops-shared';
import { SecurityWorkOrderTypeDrafts } from './SecurityWorkOrderTypeDrafts';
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
  const latest = new Map<string, number>();
  for (const type of types)
    latest.set(type.type_code, Math.max(type.version, latest.get(type.type_code) ?? 0));
  return (
    <SecurityOpsPage
      title="Work-order types"
      description="The published types of work order and the completion evidence each one needs."
      errors={[list.error]}
    >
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
      {list.isSuccess && <SecurityWorkOrderTypeDrafts published={latest} />}
    </SecurityOpsPage>
  );
}
