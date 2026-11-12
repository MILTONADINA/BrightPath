/**
 * Per-unit state table (FR-011, US-91.6). Each row has a text state chip;
 * the vocabulary value is shown exactly as the rule records it. Rows are
 * server-paged (at most 100 per page).
 */
import Chip from '@mui/material/Chip';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import type { CompetencyProgress } from '@/hooks/useTvet/competencyProgress';
import { COUNT_COLOURS, unitCountKey, unitStateLabel } from './progress-copy';

export interface ProgressUnitsTableProps {
  progress: CompetencyProgress;
  onPageChange: (page: number) => void;
}

export function ProgressUnitsTable({ progress, onPageChange }: ProgressUnitsTableProps) {
  return (
    <>
      <Table size="small" aria-labelledby="progress-units-caption">
        <caption id="progress-units-caption">State of each competency in this programme</caption>
        <TableHead>
          <TableRow>
            <TableCell component="th" scope="col">Competency</TableCell>
            <TableCell component="th" scope="col">State</TableCell>
            <TableCell component="th" scope="col">Recorded result</TableCell>
            <TableCell component="th" scope="col">Rule version</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {progress.units.map((unit) => {
            const key = unitCountKey(unit);
            return (
              <TableRow key={unit.unitVersionId} data-testid={`unit-${unit.unitKey}`}>
                <TableCell component="th" scope="row">{unit.unitKey}</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    variant="outlined"
                    label={unitStateLabel(unit)}
                    sx={{ borderColor: key ? COUNT_COLOURS[key] : 'divider', fontWeight: 500 }}
                  />
                </TableCell>
                <TableCell>{unit.result ?? '-'}</TableCell>
                <TableCell sx={{ wordBreak: 'break-all' }}>{unit.ruleVersionId}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {progress.total > progress.limit && (
        <TablePagination
          component="div"
          count={progress.total}
          page={progress.page - 1}
          rowsPerPage={progress.limit}
          rowsPerPageOptions={[progress.limit]}
          onPageChange={(_e, zeroBased) => onPageChange(zeroBased + 1)}
        />
      )}
    </>
  );
}
