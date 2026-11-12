/**
 * BPB-ALUMNI-PROFILE-CONSENT FR-012 — Fields panel of the staff consent record.
 *
 * One row per discoverable field, each with its own audience, purpose and
 * window. "School staff (this view)" is the server's own disclosure for this
 * read; the recorded grants are the latest version of each (audience, purpose)
 * stream for that field. Granting industry alone therefore shows industry and
 * leaves employer, city, country, contact and biography "Not visible". Contact
 * values are never shown here or anywhere on the staff record.
 */
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { ConsentStatusText } from './AlumniConsentGrantsPanel';
import type { FieldAudienceRow } from './alumni-consent-view-model';

export function AlumniConsentFieldsTable({
  rows,
  grantsUnavailable,
}: {
  rows: FieldAudienceRow[];
  /** Copy shown instead of recorded grants when the history read is not ready. */
  grantsUnavailable: string | null;
}) {
  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Table size="small" aria-label="Field visibility by audience">
        <TableHead>
          <TableRow>
            <TableCell component="th" scope="col">
              Field
            </TableCell>
            <TableCell component="th" scope="col">
              School staff (this view)
            </TableCell>
            <TableCell component="th" scope="col">
              Recorded grants (audience · purpose)
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.field} data-testid={`field-${row.field}`} sx={{ height: 48 }}>
              <TableCell component="th" scope="row">
                {row.label}
              </TableCell>
              <TableCell>
                {row.visibleToStaff ? (
                  <ConsentStatusText text="Visible" tone="granted" />
                ) : (
                  <ConsentStatusText text="Not visible" tone="none" />
                )}
              </TableCell>
              <TableCell>
                {grantsUnavailable ? (
                  <Typography variant="body2" color="text.secondary">
                    {grantsUnavailable}
                  </Typography>
                ) : row.grants.length === 0 ? (
                  <ConsentStatusText text="Not granted" tone="none" />
                ) : (
                  <Box component="ul" sx={{ m: 0, pl: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    {row.grants.map((grant) => (
                      <Box component="li" key={grant.key}>
                        <ConsentStatusText text={grant.text} tone={grant.tone} />
                      </Box>
                    ))}
                  </Box>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}
