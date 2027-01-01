/** Feature 33 AC-J129-1: the visitor entry procedure, its drafts and publication. */
import { Paper, Stack, Typography } from '@mui/material';
import {
  useEntryProcedureDrafts,
  useEntryProcedureInForce,
} from '@/hooks/useSecurityEntryProcedures';
import { describeEntryProcedure } from './security-entry-procedure-copy';
import { SecurityEntryProcedureDraftItem } from './SecurityEntryProcedureDraftItem';
import { SecurityEntryProcedureForm } from './SecurityEntryProcedureForm';
import {
  SecurityOpsEmpty,
  SecurityOpsLoadMore,
  SecurityOpsLoading,
  SecurityOpsPage,
  SecurityOpsRefusal,
} from './SecurityOpsStates';

export default function SecurityEntryProcedures() {
  const inForce = useEntryProcedureInForce();
  const list = useEntryProcedureDrafts();
  const drafts = list.data?.pages.flatMap((p) => p.data) ?? [];
  const current = inForce.data?.procedure;
  return (
    <SecurityOpsPage
      title="Visitor entry procedure"
      description="What the gate asks of a visitor. One person drafts a version and a different named person publishes it."
      errors={[list.error, inForce.error]}
    >
      <Typography component="h2" variant="h6" sx={{ mt: 2 }}>
        In force now
      </Typography>
      {inForce.isLoading ? (
        <SecurityOpsLoading label="Loading the procedure in force" />
      ) : inForce.isError ? (
        <SecurityOpsRefusal load error={inForce.error} onRetry={() => void inForce.refetch()} />
      ) : (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Typography>
            {current
              ? `Version ${current.version}. ${describeEntryProcedure(current)}`
              : 'No entry procedure has been published.'}
          </Typography>
        </Paper>
      )}
      <Typography component="h2" variant="h6" sx={{ mt: 3 }}>
        Drafts
      </Typography>
      {list.isLoading ? (
        <SecurityOpsLoading label="Loading drafts" />
      ) : list.error && drafts.length === 0 ? (
        <SecurityOpsRefusal load error={list.error} onRetry={() => void list.refetch()} />
      ) : drafts.length === 0 ? (
        <SecurityOpsEmpty text="No drafts yet." />
      ) : (
        <Stack component="ul" spacing={1} sx={{ p: 0, m: 0 }}>
          {drafts.map((draft, index) => (
            // Newest first: only the newest draft is published.
            <SecurityEntryProcedureDraftItem key={draft.id} draft={draft} newest={index === 0} />
          ))}
        </Stack>
      )}
      <SecurityOpsLoadMore
        hasMore={!!list.hasNextPage}
        loading={list.isFetchingNextPage}
        onMore={() => void list.fetchNextPage()}
      />
      <Typography component="h2" variant="h6" sx={{ mt: 3, mb: 1 }}>
        Draft a new version
      </Typography>
      <SecurityEntryProcedureForm />
    </SecurityOpsPage>
  );
}
