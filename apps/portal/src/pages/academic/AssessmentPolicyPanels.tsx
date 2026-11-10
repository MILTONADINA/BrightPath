import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import type { AssessmentPolicyVersion } from './assessment-screen-shared';

/** Read-only list of the school's policy versions (BP-ASSESSMENT-POLICY-001). Weights stay text. */
export function AssessmentPolicyVersionTable({ items }: { items: AssessmentPolicyVersion[] }) {
  return (
    <Table size="small" aria-label="Grading policy versions">
      <TableHead>
        <TableRow>
          <TableCell>Version</TableCell>
          <TableCell>Effective from</TableCell>
          <TableCell>Rounding</TableCell>
          <TableCell>Required total</TableCell>
          <TableCell>Components (percentage points)</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {items.map((policy) => (
          <TableRow key={policy.id}>
            <TableCell>
              {policy.version}
              {policy.effective_to === null ? ' (current)' : ''}
            </TableCell>
            <TableCell>{policy.effective_from}</TableCell>
            <TableCell>{policy.rounding_policy}</TableCell>
            <TableCell>{policy.required_total}</TableCell>
            <TableCell>
              {policy.weights.map((w) => `${w.component_key}: ${w.weight}`).join(', ')}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Supersede confirmation: grades already made keep the version they were made under. */
export function SupersedeConfirmDialog({
  open,
  pending,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onClose={onCancel} aria-labelledby="supersede-title">
      <DialogTitle id="supersede-title">Supersede the grading policy?</DialogTitle>
      <DialogContent>
        <Typography>
          New grades will use this version. Grades already made keep the version they were made
          under.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancel</Button>
        <Button variant="contained" disabled={pending} onClick={onConfirm}>
          Publish new version
        </Button>
      </DialogActions>
    </Dialog>
  );
}
