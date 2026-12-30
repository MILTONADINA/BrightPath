import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import {
  isLicenceExpired,
  type LibraryLicence,
} from '@/lib/api/library/copies-licences';
import { formatLibraryInstant } from '@/lib/api/library/library-request';
import { LIBRARY_WRAP_SX } from './LibraryViewStates.helpers';

/**
 * FR-006 licence list: seat limit, seats in use (`active_seats`, seats not yet
 * released) and expiry. An answer without the count says so instead of guessing.
 */
export function LibraryLicencesTable({ rows }: { rows: LibraryLicence[] }) {
  return (
    <TableContainer>
      <Table aria-label="Digital licences">
        <TableHead>
          <TableRow>
            <TableCell scope="col">Entitlement</TableCell>
            <TableCell scope="col">Seats</TableCell>
            <TableCell scope="col">Expiry</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((licence) => {
            const expired = isLicenceExpired(licence);
            const Icon = expired ? EventBusyIcon : EventAvailableIcon;
            return (
              <TableRow key={licence.id}>
                <TableCell component="th" scope="row" sx={LIBRARY_WRAP_SX}>
                  {licence.entitlement_ref}
                </TableCell>
                <TableCell>
                  <Typography component="span" sx={{ display: 'block' }}>
                    {`Seat limit: ${licence.concurrency_limit}`}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {licence.active_seats === null
                      ? 'Seats in use: not returned'
                      : `Seats in use: ${licence.active_seats} of ${licence.concurrency_limit}`}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
                    <Icon fontSize="small" aria-hidden="true" />
                    <Typography component="span">
                      {expired
                        ? `Expired ${formatLibraryInstant(licence.expires_at)}`
                        : `Expires ${formatLibraryInstant(licence.expires_at)}`}
                    </Typography>
                  </Box>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
