/**
 * Per-learner draft entry rows (FR-004, FR-018). The input is plain text with
 * a decimal keypad (no number spinner, so wheel/scroll never changes a score);
 * a blank cell reads "Not entered" and is saved as null, never 0. Saving is an
 * explicit per-row action.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import type { GradeVersionView } from '@/lib/api/academic-publication/grade-drafts';
import { GradeStateChip } from './GradeStateChip';
import { NOT_ENTERED_LABEL, isDraftable, type LifecycleLearner } from './grade-entry-model';
import type { DraftCell } from './use-grade-draft-cells';

export interface GradeLifecycleTableProps {
  learners: readonly LifecycleLearner[];
  maxValue: string | null;
  disabled: boolean;
  current: (learnerId: string) => GradeVersionView | null;
  cellOf: (learnerId: string) => DraftCell;
  onEdit: (learnerId: string, input: string) => void;
  onSave: (learnerId: string) => void;
}

function helperText(cell: DraftCell): string {
  if (cell.error) return cell.error;
  if (cell.status === 'saving') return 'Saving draft…';
  if (cell.status === 'saved') return 'Draft saved · pending, not published';
  if (cell.dirty) return 'Unsaved change';
  return '';
}

export function GradeLifecycleTable(props: GradeLifecycleTableProps) {
  const { learners, maxValue, disabled, current, cellOf, onEdit, onSave } = props;
  return (
    <Table size="small" aria-label="Grade drafts">
      <TableHead>
        <TableRow>
          <TableCell>Learner</TableCell>
          <TableCell>Score (out of {maxValue ?? '—'})</TableCell>
          <TableCell>Base version</TableCell>
          <TableCell>Status</TableCell>
          <TableCell><Box component="span" sx={{ position: 'absolute', left: -9999 }}>Actions</Box></TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {learners.map(({ learnerId, label }) => {
          const view = current(learnerId);
          const cell = cellOf(learnerId);
          const editable = !disabled && isDraftable(view);
          const fieldId = `grade-${learnerId}`;
          return (
            <TableRow key={learnerId} data-testid={`grade-row-${learnerId}`}>
              <TableCell component="th" scope="row">{label}</TableCell>
              <TableCell sx={{ minWidth: 200 }}>
                <TextField
                  id={fieldId}
                  size="small"
                  value={cell.input}
                  placeholder={NOT_ENTERED_LABEL}
                  disabled={!editable || cell.status === 'saving'}
                  error={cell.status === 'error' || cell.status === 'unknown'}
                  helperText={helperText(cell) || ' '}
                  onChange={(event) => onEdit(learnerId, event.target.value)}
                  slotProps={{
                    htmlInput: {
                      inputMode: 'decimal',
                      'aria-label': `Score for ${label}`,
                      autoComplete: 'off',
                    },
                  }}
                />
              </TableCell>
              <TableCell>{view ? String(view.version) : 'none'}</TableCell>
              <TableCell><GradeStateChip view={view} /></TableCell>
              <TableCell>
                <Button
                  size="small"
                  variant="outlined"
                  sx={{ minHeight: 48, minWidth: 96 }}
                  disabled={!editable || !cell.dirty || cell.status === 'saving'}
                  onClick={() => onSave(learnerId)}
                  aria-label={`Save draft for ${label}`}
                >
                  {cell.status === 'unknown' ? 'Retry save' : 'Save draft'}
                </Button>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
