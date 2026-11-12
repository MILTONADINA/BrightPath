import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import {
  fetchReleaseOperations,
  releaseGroupLabel,
  type ReleaseOperationsPage,
} from '@/lib/api/saas-lifecycle';
import { LifecycleStatusChip } from '@/pages/billing/saas-standing/LifecycleStatusChip';
import { ListError, ListSkeleton, PageControls } from './ListStates';
import { useKeysetPages } from './useKeysetPages';

/**
 * Read-only release operations viewer (feature 93 Screen Requirements (3),
 * FR-002): each catalogued atomic operation with its enabled/disabled state
 * in the active profile and the atomic requirement it maps to. There is no
 * family-level entry and no write control on this page.
 */
export default function ReleaseOperationsViewer() {
  const pages = useKeysetPages(['saas-lifecycle', 'release-operations'], fetchReleaseOperations);
  const { query } = pages;
  const profileId = (query.data as ReleaseOperationsPage | undefined)?.profile_id;

  let content: JSX.Element;
  if (query.isPending) content = <ListSkeleton label="Loading release operations" />;
  else if (query.isError)
    content = <ListError error={query.error} onRetry={() => void query.refetch()} testId="saas-release-ops" />;
  else if (query.data.data.length === 0)
    content = <Typography color="text.secondary">No operations are catalogued.</Typography>;
  else
    content = (
      <>
        <TableContainer sx={{ overflowX: 'auto' }}>
          <Table size="small" aria-label="Release operations">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Operation</TableCell>
                <TableCell scope="col">Authority group</TableCell>
                <TableCell scope="col">Route</TableCell>
                <TableCell scope="col">Requirement</TableCell>
                <TableCell scope="col">State</TableCell>
                <TableCell scope="col">Why disabled</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {query.data.data.map((op) => (
                <TableRow key={op.catalogue_operation_id}>
                  <TableCell scope="row" sx={{ fontFamily: 'monospace', overflowWrap: 'anywhere' }}>
                    {op.catalogue_operation_id}
                  </TableCell>
                  <TableCell>{releaseGroupLabel(op.group)}</TableCell>
                  <TableCell sx={{ fontFamily: 'monospace', overflowWrap: 'anywhere' }}>
                    {op.path ? `${op.method} ${op.path}` : 'No route'}
                  </TableCell>
                  <TableCell>
                    {op.requirement_id}
                    <Box component="span" sx={{ display: 'block', color: 'text.secondary', fontSize: '0.8125rem' }}>
                      {op.acceptance_id}
                    </Box>
                  </TableCell>
                  <TableCell>
                    <LifecycleStatusChip
                      label={op.enabled ? 'Enabled' : 'Disabled'}
                      tone={op.enabled ? 'success' : 'default'}
                      context="Operation state"
                    />
                  </TableCell>
                  <TableCell sx={{ overflowWrap: 'anywhere' }}>
                    {op.enabled ? '-' : op.refusals.length ? op.refusals.join(', ') : 'Not admitted'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <PageControls
          label="Release operations"
          pageNumber={pages.pageNumber}
          hasNext={pages.hasNext}
          hasPrevious={pages.hasPrevious}
          onNext={pages.next}
          onPrevious={pages.previous}
        />
      </>
    );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, px: 2, py: 3 }}>
      <Box>
        <Typography component="h1" variant="h4" sx={{ fontWeight: 700 }}>
          Release operations
        </Typography>
        <Typography color="text.secondary">
          Read only. Each operation is enabled only by its own atomic requirement and authority
          {profileId ? ` in profile ${profileId}` : ''}.
        </Typography>
      </Box>
      <Card variant="outlined">
        <CardContent>{content}</CardContent>
      </Card>
    </Box>
  );
}
