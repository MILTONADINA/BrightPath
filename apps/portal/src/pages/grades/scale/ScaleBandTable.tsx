/**
 * FR-003: interval table for a grading scale version. Each band states its
 * label, exact decimal endpoints, whether each endpoint belongs to the band,
 * and exact decimal grade points. No row is prefilled: a new row is blank so no
 * example scale can be activated by accident (FR-002).
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import IconButton from '@mui/material/IconButton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { DECIMAL_PATTERN, type ScaleBandDraft } from './scaleIntervals';

export const MAX_SCALE_BANDS = 100;

export const BLANK_BAND: ScaleBandDraft = {
  label: '',
  lower: '',
  upper: '',
  lower_inclusive: true,
  upper_inclusive: false,
  points: '',
};

interface ScaleBandTableProps {
  bands: ScaleBandDraft[];
  unit: string;
  disabled?: boolean;
  onChange: (bands: ScaleBandDraft[]) => void;
}

const decimalError = (value: string) => value !== '' && !DECIMAL_PATTERN.test(value.trim());

export function ScaleBandTable({ bands, unit, disabled, onChange }: ScaleBandTableProps) {
  const update = (index: number, patch: Partial<ScaleBandDraft>) =>
    onChange(bands.map((band, i) => (i === index ? { ...band, ...patch } : band)));
  const remove = (index: number) => onChange(bands.filter((_, i) => i !== index));
  const add = () => onChange([...bands, { ...BLANK_BAND }]);
  const unitText = unit.trim() || 'input unit';

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small" aria-label="Grading bands">
          <TableHead>
            <TableRow>
              <TableCell>Label</TableCell>
              <TableCell>Lower ({unitText})</TableCell>
              <TableCell>Lower included</TableCell>
              <TableCell>Upper ({unitText})</TableCell>
              <TableCell>Upper included</TableCell>
              <TableCell>Grade points</TableCell>
              <TableCell><Box component="span" sx={{ position: 'absolute', left: -9999 }}>Actions</Box></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {bands.map((band, index) => {
              const row = band.label.trim() || `row ${index + 1}`;
              return (
                <TableRow key={index}>
                  <TableCell>
                    <TextField size="small" value={band.label} disabled={disabled}
                      inputProps={{ 'aria-label': `Band ${index + 1} label`, maxLength: 40 }}
                      onChange={(e) => update(index, { label: e.target.value })} />
                  </TableCell>
                  <TableCell>
                    <TextField size="small" value={band.lower} disabled={disabled} error={decimalError(band.lower)}
                      inputProps={{ 'aria-label': `Band ${row} lower endpoint`, inputMode: 'decimal' }}
                      onChange={(e) => update(index, { lower: e.target.value })} />
                  </TableCell>
                  <TableCell>
                    <Checkbox checked={band.lower_inclusive} disabled={disabled}
                      inputProps={{ 'aria-label': `Band ${row} includes its lower endpoint` }}
                      onChange={(e) => update(index, { lower_inclusive: e.target.checked })} />
                  </TableCell>
                  <TableCell>
                    <TextField size="small" value={band.upper} disabled={disabled} error={decimalError(band.upper)}
                      inputProps={{ 'aria-label': `Band ${row} upper endpoint`, inputMode: 'decimal' }}
                      onChange={(e) => update(index, { upper: e.target.value })} />
                  </TableCell>
                  <TableCell>
                    <Checkbox checked={band.upper_inclusive} disabled={disabled}
                      inputProps={{ 'aria-label': `Band ${row} includes its upper endpoint` }}
                      onChange={(e) => update(index, { upper_inclusive: e.target.checked })} />
                  </TableCell>
                  <TableCell>
                    <TextField size="small" value={band.points} disabled={disabled} error={decimalError(band.points)}
                      inputProps={{ 'aria-label': `Band ${row} grade points`, inputMode: 'decimal' }}
                      onChange={(e) => update(index, { points: e.target.value })} />
                  </TableCell>
                  <TableCell>
                    <IconButton aria-label={`Remove band ${row}`} disabled={disabled} onClick={() => remove(index)}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Box>
      <Box>
        <Button startIcon={<AddIcon />} onClick={add} disabled={disabled || bands.length >= MAX_SCALE_BANDS}>
          Add band
        </Button>
      </Box>
    </Box>
  );
}
