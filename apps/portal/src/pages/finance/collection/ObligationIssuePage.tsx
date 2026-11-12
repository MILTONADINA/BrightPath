/**
 * Issue obligations (feature 19 Screen Requirements, FR-007, US-19.3 portal
 * half). Shows the frozen fee version that will be used, starts one cohort
 * issuance under one intent, then shows per-item results with refusals and a
 * resume action. Only a published version can issue; the server freezes the
 * cohort at capture and a retry never recaptures a different one.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { getFeeVersion, getObligationBatch, issueObligationBatch } from './collection-api';
import { classifyCollectionError } from './collection-errors';
import {
  CollectionEmpty,
  CollectionFailureNotice,
  CollectionLoading,
  CollectionOfflineBanner,
  TARGET_SX,
} from './CollectionStates';
import { ObligationBatchResults } from './ObligationBatchResults';
import { useCollectionAction } from './use-collection-action';

function VersionPreview({ versionId, onIssued }: { versionId: string; onIssued: (batchId: string) => void }) {
  const online = useOnlineStatus();
  const version = useQuery({
    queryKey: ['finance-collection', 'fee-version', versionId],
    queryFn: () => getFeeVersion(versionId),
    retry: false,
  });
  const issue = useCollectionAction((intentId) => issueObligationBatch(intentId, versionId));

  if (version.isPending) return <CollectionLoading label="Loading fee version" />;
  if (version.isError) {
    return (
      <CollectionFailureNotice
        failure={classifyCollectionError(version.error, { mutation: false, online })}
        onRetry={() => void version.refetch()}
      />
    );
  }
  const v = version.data;
  const start = async () => {
    const batch = await issue.execute();
    if (batch) onIssued(batch.id);
  };
  return (
    <Box component="section" aria-labelledby="issue-preview-title">
      <Typography id="issue-preview-title" variant="h6" component="h2">
        Fee version {v.version} (frozen)
      </Typography>
      <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 2, m: 0, mb: 2 }}>
        <Typography component="dt" sx={{ fontWeight: 600 }}>Period</Typography>
        <Typography component="dd" sx={{ m: 0 }}>{v.period ?? 'Not set'}</Typography>
        <Typography component="dt" sx={{ fontWeight: 600 }}>Learner group</Typography>
        <Typography component="dd" sx={{ m: 0 }}>{v.cohort ?? 'Not set'}</Typography>
        <Typography component="dt" sx={{ fontWeight: 600 }}>Currency</Typography>
        <Typography component="dd" sx={{ m: 0 }}>{v.currency ?? 'Not set'}</Typography>
      </Box>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        The learner list is taken once when issuing starts. Later enrolment changes do not alter
        this run; a new run sees them. Each learner gets at most one invoice from this run.
      </Typography>
      {issue.failure && (
        <CollectionFailureNotice
          failure={issue.failure}
          onRetry={issue.failure.kind === 'indeterminate' ? () => void start() : undefined}
          retryLabel="Check again"
        />
      )}
      <Button
        variant="contained"
        disabled={!online || issue.phase === 'running' || !v.currency}
        onClick={() => void start()}
        sx={TARGET_SX}
      >
        {issue.phase === 'running' ? 'Issuing…' : 'Issue invoices from this version'}
      </Button>
    </Box>
  );
}

function BatchView({ batchId }: { batchId: string }) {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const [cursor, setCursor] = useState<string | null>(null);
  const batch = useQuery({
    queryKey: ['finance-collection', 'obligation-batch', batchId, cursor],
    queryFn: () => getObligationBatch(batchId, cursor),
    retry: false,
  });
  if (batch.isPending) return <CollectionLoading label="Loading issuance results" rows={5} />;
  if (batch.isError) {
    return (
      <CollectionFailureNotice
        failure={classifyCollectionError(batch.error, { mutation: false, online })}
        onRetry={() => void batch.refetch()}
      />
    );
  }
  return (
    <ObligationBatchResults
      batch={batch.data}
      onChanged={() =>
        void queryClient.invalidateQueries({ queryKey: ['finance-collection', 'obligation-batch', batchId] })
      }
      onNextPage={() => setCursor(batch.data.items.next_cursor)}
    />
  );
}

export default function ObligationIssuePage() {
  const online = useOnlineStatus();
  const [params, setParams] = useSearchParams();
  const versionId = params.get('version');
  const batchId = params.get('batch');

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3 }}>
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        Issue invoices
      </Typography>
      <CollectionOfflineBanner online={online} />
      <Paper variant="outlined" sx={{ p: 2 }}>
        {batchId ? (
          <BatchView batchId={batchId} />
        ) : versionId ? (
          <VersionPreview versionId={versionId} onIssued={(id) => setParams({ batch: id })} />
        ) : (
          <CollectionEmpty title="Choose a published fee version">
            Open Fee drafts and versions and choose “Issue invoices” on a published version.
          </CollectionEmpty>
        )}
        {!batchId && !versionId && (
          <Box sx={{ textAlign: 'center' }}>
            <Button component={RouterLink} to="/finance/collection/fee-drafts" sx={TARGET_SX}>
              Go to fee drafts and versions
            </Button>
          </Box>
        )}
      </Paper>
    </Box>
  );
}
