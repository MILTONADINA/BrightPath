/**
 * Issue obligations (feature 19 Screen Requirements, FR-007, US-19.3 portal
 * half). Reads the selected version through the declared fee-policy read,
 * starts one cohort issuance from a published version, then shows the batch's
 * declared counts with the separate per-learner item page. Only a published
 * version can issue; the server freezes the cohort at capture.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  getFeePolicy,
  getObligationBatch,
  issueObligationBatch,
  listObligationItems,
} from './collection-api';
import { classifyCollectionError } from './collection-errors';
import {
  CollectionCommitNotices,
  CollectionFailureNotice,
  CollectionLoading,
  CollectionOfflineBanner,
} from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import { ObligationBatchResults } from './ObligationBatchResults';
import { PublishedVersionPicker } from './PublishedVersionPicker';
import { FeeLines, publishedText, versionReference, versionScope } from './fee-version-identity';
import { useCollectionAction } from './use-collection-action';

function VersionPreview({
  versionId,
  onIssued,
}: {
  versionId: string;
  onIssued: (batchId: string) => void;
}) {
  const online = useOnlineStatus();
  const version = useQuery({
    queryKey: ['finance-collection', 'fee-policy', versionId],
    queryFn: () => getFeePolicy(versionId),
    retry: false,
  });
  const [termId, setTermId] = useState('');
  const issue = useCollectionAction((intentId) =>
    issueObligationBatch(intentId, versionId, termId || undefined), [versionId,termId]
  );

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
  const published = v.status === 'published';
  const scope = versionScope(v);
  const start = async () => {
    const batch = await issue.execute();
    if (batch) onIssued(batch.id);
  };
  return (
    <Box component="section" aria-labelledby="issue-preview-title">
      <Typography id="issue-preview-title" variant="h6" component="h2">
        {published ? `Fee version ${v.version_no ?? '—'} (frozen)` : 'Draft fee revision'}
      </Typography>
      <Box
        component="dl"
        sx={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 2, m: 0, mb: 2 }}
      >
        <Typography component="dt" sx={{ fontWeight: 600 }}>
          Fee
        </Typography>
        <Typography component="dd" sx={{ m: 0 }}>
          {v.name}
        </Typography>
        <Typography component="dt" sx={{ fontWeight: 600 }}>
          Academic year
        </Typography>
        <Typography component="dd" sx={{ m: 0 }}>
          {scope.year}
        </Typography>
        <Typography component="dt" sx={{ fontWeight: 600 }}>
          Grade level
        </Typography>
        <Typography component="dd" sx={{ m: 0 }}>
          {scope.grade}
        </Typography>
        <Typography component="dt" sx={{ fontWeight: 600 }}>
          School
        </Typography>
        <Typography component="dd" sx={{ m: 0 }}>
          {scope.school}
        </Typography>
        <Typography component="dt" sx={{ fontWeight: 600 }}>
          Currency
        </Typography>
        <Typography component="dd" sx={{ m: 0 }}>
          {v.currency ?? 'Not set'}
        </Typography>
        {published && (
          <>
            <Typography component="dt" sx={{ fontWeight: 600 }}>
              Published
            </Typography>
            <Typography component="dd" sx={{ m: 0 }}>
              {publishedText(v)}
            </Typography>
            <Typography component="dt" sx={{ fontWeight: 600 }}>
              Version reference
            </Typography>
            <Typography component="dd" sx={{ m: 0 }}>
              {versionReference(v)}
            </Typography>
            <Typography component="dt" sx={{ fontWeight: 600 }}>
              Fee lines
            </Typography>
            <Typography component="dd" sx={{ m: 0 }}>
              <FeeLines version={v} />
            </Typography>
          </>
        )}
      </Box>
      {!published && (
        <Typography role="status" color="text.secondary" sx={{ mb: 2 }}>
          This fee is still a draft revision. Publish it before issuing invoices.
        </Typography>
      )}
      {published && scope.blocked && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {scope.blocked}.
        </Alert>
      )}
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        The learner list is taken once when issuing starts. Later enrolment changes do not alter
        this run; a new run sees them. Each learner gets at most one invoice from this run.
      </Typography>
      {published && v.requires_term && (
        <TextField
          select
          required
          fullWidth
          label="Term"
          value={termId}
          onChange={(event) => {
            // Another term is another request, never a retry of the last one.
            issue.reset();
            setTermId(event.target.value);
          }}
          helperText="This fee version has a term fee: choose the term to bill."
          sx={{ mb: 2, maxWidth: 360 }}
        >
          {(v.term_choices ?? []).map((term) => (
            <MenuItem key={term.id} value={term.id}>
              {term.name}
            </MenuItem>
          ))}
        </TextField>
      )}
      {issue.failure && (
        <CollectionFailureNotice
          failure={issue.failure}
          onRetry={issue.failure.kind === 'indeterminate' ? () => void start() : undefined}
          retryLabel="Check again"
        />
      )}
      {issue.phase === 'running' && <CollectionCommitNotices running />}
      <Button
        variant="contained"
        disabled={
          !online ||
          !published ||
          issue.phase === 'running' ||
          !v.currency ||
          scope.blocked !== null ||
          (v.requires_term === true && !termId)
        }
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
  const [cursor, setCursor] = useState<number | null>(null);
  const batch = useQuery({
    queryKey: ['finance-collection', 'obligation-batch', batchId],
    queryFn: () => getObligationBatch(batchId),
    retry: false,
  });
  const items = useQuery({
    queryKey: ['finance-collection', 'obligation-batch', batchId, 'items', cursor],
    queryFn: () => listObligationItems(batchId, cursor),
    retry: false,
  });
  if (batch.isPending || items.isPending) {
    return <CollectionLoading label="Loading issuance results" rows={5} />;
  }
  if (batch.isError) {
    return (
      <CollectionFailureNotice
        failure={classifyCollectionError(batch.error, { mutation: false, online })}
        onRetry={() => void batch.refetch()}
      />
    );
  }
  if (items.isError) {
    return (
      <CollectionFailureNotice
        failure={classifyCollectionError(items.error, { mutation: false, online })}
        onRetry={() => void items.refetch()}
      />
    );
  }
  return (
    <ObligationBatchResults
      batch={batch.data}
      items={items.data}
      onChanged={() =>
        void queryClient.invalidateQueries({
          queryKey: ['finance-collection', 'obligation-batch', batchId],
        })
      }
      onNextPage={() => setCursor(items.data.next_cursor)}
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
      <Typography variant="body2" sx={{ mb: 2 }}>
        Check single invoices before issuing. The duplicate check does not include invoices created by hand.
      </Typography>
      <Paper variant="outlined" sx={{ p: 2 }}>
        {batchId ? (
          <BatchView batchId={batchId} />
        ) : versionId ? (
          <VersionPreview versionId={versionId} onIssued={(id) => setParams({ batch: id })} />
        ) : (
          <PublishedVersionPicker onPick={(id) => setParams({ version: id })} />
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
