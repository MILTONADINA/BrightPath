import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import {
  copyConditionLabel,
  copyStatusLabel,
  type LibraryCopy,
} from '@/lib/api/library/copies-licences';
import { LIBRARY_TARGET_SX, LIBRARY_WRAP_SX } from './LibraryViewStates.helpers';

function StatusIcon({ status }: { status: string }) {
  if (status === 'available') return <CheckCircleOutlineIcon fontSize="small" aria-hidden="true" />;
  if (status === 'retired') return <BlockIcon fontSize="small" aria-hidden="true" />;
  return <ReportProblemOutlinedIcon fontSize="small" aria-hidden="true" />;
}

/** FR-006 copy list: condition and custody shown as text plus icon. */
export function LibraryCopiesTable(props: {
  rows: LibraryCopy[];
  actionsDisabled: boolean;
  onRetire: (copy: LibraryCopy) => void;
}) {
  return (
    <TableContainer>
      <Table aria-label="Physical copies">
        <TableHead>
          <TableRow>
            <TableCell scope="col">Copy</TableCell>
            <TableCell scope="col">Condition</TableCell>
            <TableCell scope="col">Custody</TableCell>
            <TableCell scope="col">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {props.rows.map((copy) => (
            <TableRow key={copy.id}>
              <TableCell component="th" scope="row" sx={LIBRARY_WRAP_SX}>
                {copy.copy_identifier}
              </TableCell>
              <TableCell>{copyConditionLabel(copy.condition)}</TableCell>
              <TableCell>
                <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
                  <StatusIcon status={copy.status} />
                  <Typography component="span">{copyStatusLabel(copy.status)}</Typography>
                </Box>
                <Typography variant="body2" color="text.secondary">
                  {`Custody version ${copy.custody_version}`}
                </Typography>
              </TableCell>
              <TableCell>
                {copy.status === 'retired' ? (
                  <Typography variant="body2">No actions</Typography>
                ) : (
                  <Button
                    variant="outlined"
                    sx={LIBRARY_TARGET_SX}
                    disabled={props.actionsDisabled}
                    aria-label={`Retire copy ${copy.copy_identifier}`}
                    onClick={() => props.onRetire(copy)}
                  >
                    Retire
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
