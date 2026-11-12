/**
 * FR-006 borrower fields shared by the checkout and reservation panels.
 * OPEN QUESTION (FR-006): there is no library borrower search route, so the desk
 * takes the borrower reference directly; the server checks it against the
 * school (assertBorrowerInBookOrganization).
 */
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import type { LibraryBorrowerInput, LibraryBorrowerType } from '@/lib/api/library/circulation-desk';

export const EMPTY_BORROWER: LibraryBorrowerInput = { borrower_id: '', borrower_type: 'student' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isReference(value: string): boolean {
  return UUID.test(value.trim());
}

export function DeskBorrowerFields(props: {
  value: LibraryBorrowerInput;
  onChange: (value: LibraryBorrowerInput) => void;
}) {
  const { value } = props;
  const showError = value.borrower_id !== '' && !isReference(value.borrower_id);
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
      <TextField
        label="Borrower reference"
        value={value.borrower_id}
        onChange={(e) => props.onChange({ ...value, borrower_id: e.target.value })}
        error={showError}
        helperText={showError ? 'Enter the full borrower reference.' : 'The reference from the borrower record.'}
        fullWidth
      />
      <TextField
        select
        label="Borrower type"
        value={value.borrower_type}
        onChange={(e) => props.onChange({ ...value, borrower_type: e.target.value as LibraryBorrowerType })}
        sx={{ minWidth: 160 }}
      >
        <MenuItem value="student">Student</MenuItem>
        <MenuItem value="staff">Staff</MenuItem>
      </TextField>
    </Stack>
  );
}
