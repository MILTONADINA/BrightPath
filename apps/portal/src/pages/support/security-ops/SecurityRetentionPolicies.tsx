/** Feature 33 AC-J131-1: retention policy versions, their drafts and publication. */
import { useState } from 'react';
import { MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import {
  useRetentionDrafts,
  useRetentionInForce,
  useRetentionVersions,
  type RecordKind,
} from '@/hooks/useSecurityRetentionPolicies';
import { RECORD_KIND_LABELS } from './security-retention-copy';
import { SecurityRetentionPolicyDraftItem } from './SecurityRetentionPolicyDraftItem';
import { SecurityRetentionPolicyForm } from './SecurityRetentionPolicyForm';
import {
  SecurityOpsEmpty,
  SecurityOpsLoadMore,
  SecurityOpsLoading,
  SecurityOpsPage,
  SecurityOpsRefusal,
} from './SecurityOpsStates';

export default function SecurityRetentionPolicies() {
  const [kind, setKind] = useState<RecordKind>('visitor_entry');
  const inForce = useRetentionInForce(kind);
  const versions = useRetentionVersions(kind);
  const list = useRetentionDrafts();
  const drafts = list.data?.pages.flatMap((p) => p.data) ?? [];
  const published = versions.data?.pages.flatMap((p) => p.data) ?? [];
  const current = inForce.data?.policy;
  // The list is newest first: the first of a record and class is its newest.
  const seen = new Set<string>();
  return (
    <SecurityOpsPage
      title="Retention policies"
      description="How long each kind of security record is kept. One person drafts a version and a different named person publishes it."
      errors={[list.error, inForce.error, versions.error]}
    >
      <TextField
        select
        label="Show versions of"
        value={kind}
        onChange={(e) => setKind(e.target.value as RecordKind)}
        sx={{ mt: 2, minWidth: 240 }}
      >
        {(Object.keys(RECORD_KIND_LABELS) as RecordKind[]).map((value) => (
          <MenuItem key={value} value={value}>
            {RECORD_KIND_LABELS[value]}
          </MenuItem>
        ))}
      </TextField>
      <Typography component="h2" variant="h6" sx={{ mt: 2 }}>
        In force now
      </Typography>
      {inForce.isLoading ? (
        <SecurityOpsLoading label="Loading the policy in force" />
      ) : inForce.isError ? (
        <SecurityOpsRefusal load error={inForce.error} onRetry={() => void inForce.refetch()} />
      ) : (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Typography>
            {current
              ? `Version ${current.version}: keep for ${current.period_days} days.`
              : 'No retention policy has been published.'}
          </Typography>
        </Paper>
      )}
      {published.length > 0 && (
        <Stack component="ul" aria-label="Published versions" sx={{ p: 0 }}>
          {published.map((v) => (
            <Typography component="li" variant="body2" key={v.id} sx={{ listStyle: 'none' }}>
              Version {v.version}, {v.retention_class}: {v.period_days} days
            </Typography>
          ))}
        </Stack>
      )}
      <SecurityOpsLoadMore
        hasMore={!!versions.hasNextPage}
        loading={versions.isFetchingNextPage}
        onMore={() => void versions.fetchNextPage()}
      />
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
          {drafts.map((draft) => {
            const key = `${draft.record_kind} ${draft.retention_class}`;
            const newest = !seen.has(key);
            seen.add(key);
            return (
              <SecurityRetentionPolicyDraftItem key={draft.id} draft={draft} newest={newest} />
            );
          })}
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
      <SecurityRetentionPolicyForm />
    </SecurityOpsPage>
  );
}
