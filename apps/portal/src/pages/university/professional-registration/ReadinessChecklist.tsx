import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { itemStateText, type Readiness } from './professionalRegistrationApi';

const STALE_TEXT: Record<string, string> = {
  checklist_changed: 'the regulator checklist has a newer effective version',
  evidence_corrected: 'evidence was corrected after this readiness was computed',
  case_superseded: 'this case was superseded by a newer version',
};

function staleReason(reason: string | null): string {
  if (!reason) return 'the case changed after this readiness was computed';
  return STALE_TEXT[reason] ?? 'the case changed after this readiness was computed';
}

/**
 * FR-019 readiness checklist. Every item state is printed as text (Verified,
 * Pending, Expired, Disputed, Unverified, Missing); colour is never the only
 * signal. The result is preparation readiness only: it never states
 * eligibility, submission, registration or a licence.
 */
export function ReadinessChecklist({ readiness }: { readiness: Readiness }) {
  return (
    <Box component="section" aria-labelledby="readiness-heading">
      <Typography id="readiness-heading" variant="h6" component="h2" gutterBottom>
        Preparation readiness
      </Typography>
      <Typography variant="body2" sx={{ mb: 1 }}>
        Regulator {readiness.regulator_ref}, jurisdiction {readiness.jurisdiction_code}, route {readiness.route_ref}.
        Checklist version {readiness.checklist_version_ref}; case version {readiness.case_version_no}.
      </Typography>
      {readiness.stale && (
        <Alert severity="warning" role="status" sx={{ mb: 2 }}>
          Readiness is stale: {staleReason(readiness.stale_reason)}.
          {readiness.current_checklist_version_ref &&
          readiness.current_checklist_version_ref !== readiness.checklist_version_ref
            ? ` The current checklist version is ${readiness.current_checklist_version_ref}.`
            : ''}{' '}
          Prior case provenance is kept.
        </Alert>
      )}
      <Typography variant="body1" sx={{ mb: 2, fontWeight: 600 }} role="status">
        {readiness.stale
          ? 'Preparation readiness: not current (stale)'
          : readiness.preparation_ready
            ? 'Preparation readiness: all required items are satisfied for preparation'
            : 'Preparation readiness: not yet complete'}
      </Typography>
      {readiness.items.length === 0 ? (
        <Typography color="text.secondary">This checklist has no items.</Typography>
      ) : (
        <Table size="small" aria-label="Checklist items">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Item</TableCell>
              <TableCell scope="col">Status</TableCell>
              <TableCell scope="col">Requirement</TableCell>
              <TableCell scope="col">Satisfied for preparation</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {readiness.items.map((item) => (
              <TableRow key={item.checklist_item_id ?? item.item_key}>
                <TableCell component="th" scope="row">
                  {item.label}
                </TableCell>
                <TableCell>{itemStateText(item.state)}</TableCell>
                <TableCell>{item.requires_verified ? 'Verified evidence required' : 'Evidence required'}</TableCell>
                <TableCell>{item.satisfied ? 'Yes' : 'No'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Typography variant="caption" component="p" sx={{ mt: 1 }}>
        Not submitted to any regulator. An uploaded certificate or elapsed placement dates never satisfy a verified item.
      </Typography>
    </Box>
  );
}
