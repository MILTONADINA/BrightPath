import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import DownloadIcon from '@mui/icons-material/Download';
import type { ReactNode } from 'react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useTenantIsolationAuditSearch, type AuditSearchScope } from '@/hooks/useTenantIsolationAuditSearch';
import { AuditSearchFilters } from './AuditSearchFilters';
import { AuditFactsTable } from './AuditFactsTable';
import { ConsistencyChip } from './ConsistencyChip';
import { formatAsOf } from './ConsistencyChip.helpers';
import { EmptyState, LoadingRows, OfflineState, RequestErrorState } from './TenantIsolationStates';

/**
 * Feature 37 US-37.1 / FR-001 / FR-002 shared audit-search panel. The school
 * administrator and the platform operator use the same components; the
 * backend derives the scope (own school vs closed control-plane facts), so
 * the operator variant only changes the filter controls and columns.
 */
export interface AuditSearchPanelProps {
  scope: AuditSearchScope;
}

export function AuditSearchPanel({ scope }: AuditSearchPanelProps) {
  const online = useOnlineStatus();
  const search = useTenantIsolationAuditSearch(scope);
  const operator = scope === 'operator';
  const { page, error, exportState } = search;

  let body: ReactNode;
  if (!online) body = <OfflineState />;
  else if (error) body = <RequestErrorState error={error} onAction={search.restart} />;
  else if (search.isLoading || !page) body = <LoadingRows />;
  else if (page.data.length === 0 && search.pageIndex === 0) body = <EmptyState />;
  else
    body = (
      <AuditFactsTable
        rows={page.data}
        pageIndex={search.pageIndex}
        hasMore={page.meta.hasMore}
        busy={search.isFetching}
        onNext={search.next}
        onPrevious={search.previous}
        showTenant={operator}
      />
    );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <AuditSearchFilters
          value={search.draft}
          onChange={search.setDraft}
          onApply={search.apply}
          onClear={search.clear}
          operator={operator}
          disabled={!online}
        />
      </Paper>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        {page && !error && online && (
          <ConsistencyChip kind="page" consistency={page.meta.consistency} asOf={page.meta.cohort?.as_of ?? null} />
        )}
        <Button
          variant="outlined"
          startIcon={<DownloadIcon />}
          onClick={() => void search.exportSnapshot()}
          disabled={!online || exportState.status === 'running'}
        >
          {exportState.status === 'running' ? 'Exporting snapshot...' : 'Export snapshot (CSV)'}
        </Button>
        {exportState.status === 'done' && (
          <Typography variant="body2" role="status" sx={{ color: 'text.secondary' }}>
            Exported {exportState.snapshot.cohort_count} record(s): snapshot of {formatAsOf(exportState.snapshot.as_of)}.
          </Typography>
        )}
      </Box>
      {exportState.status === 'error' && (
        <RequestErrorState
          error={exportState.error}
          onAction={exportState.error.kind === 'SNAPSHOT_EXPIRED' ? () => void search.restartExport() : () => void search.exportSnapshot()}
        />
      )}
      {body}
    </Box>
  );
}

export default AuditSearchPanel;
