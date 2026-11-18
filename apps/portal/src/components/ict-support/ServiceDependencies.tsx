/**
 * Service dependencies (spec Screen Requirements): owner/status table with
 * read-only approved references (O-20-2: typed {kind, identifier, label}) and
 * a clear statement that a record grants no activation or secret access.
 * Read only in the portal: no service write path is offered here.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useIctServices } from '@/hooks/useITSupport';
import type { IctServiceReference } from './ict-types';
import { ICT_SERVICE_STATUS_LABEL, labelOf, shortRef } from './ict-format';
import { IctLoadMore, IctQueryState } from './IctViewStates';

function referenceText(ref: IctServiceReference | null): string {
  if (!ref) return 'None';
  return ref.label ? `${ref.label} (${ref.kind}: ${ref.identifier})` : `${ref.kind}: ${ref.identifier}`;
}

export function ServiceDependencies() {
  const query = useIctServices();
  return (
    <Box component="section" aria-labelledby="ict-services-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="ict-services-heading" component="h2" variant="h6">Service dependencies</Typography>
      <Alert severity="info" data-testid="ict-service-no-authority">
        These records only describe which services the school depends on and who owns them. A record does not
        switch any service on, does not give access to passwords or keys, and does not change any provider account.
      </Alert>
      <IctQueryState query={query} label="service dependencies" isEmpty={query.rows.length === 0}
        emptyTitle="No service dependencies recorded">
        <TableContainer>
          <Table size="small" aria-label="Service dependencies">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Service</TableCell>
                <TableCell scope="col">Owner</TableCell>
                <TableCell scope="col">Status</TableCell>
                <TableCell scope="col">Provider account (environment)</TableCell>
                <TableCell scope="col">Approved reference</TableCell>
                <TableCell scope="col">Separate authority needed</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {query.rows.map((s) => (
                <TableRow key={s.id}>
                  <TableCell component="th" scope="row" sx={{ overflowWrap: 'anywhere' }}>{s.name}</TableCell>
                  <TableCell>{shortRef(s.owner_id)}</TableCell>
                  <TableCell>Status: {labelOf(ICT_SERVICE_STATUS_LABEL, s.status)}</TableCell>
                  <TableCell sx={{ overflowWrap: 'anywhere' }}>
                    {s.provider_account_ref ? `${s.provider_account_ref} (${s.environment ?? 'environment not recorded'})` : 'None'}
                  </TableCell>
                  <TableCell sx={{ overflowWrap: 'anywhere' }}>{referenceText(s.approved_reference)}</TableCell>
                  <TableCell>
                    {s.separate_authority_dependencies.length > 0
                      ? s.separate_authority_dependencies.join(', ')
                      : 'None listed'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <IctLoadMore hasNextPage={query.hasNextPage} isFetchingNextPage={query.isFetchingNextPage}
          fetchNextPage={query.fetchNextPage} label="service dependencies" />
      </IctQueryState>
    </Box>
  );
}
