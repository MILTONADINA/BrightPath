import Autocomplete from '@mui/material/Autocomplete';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { fetchAllFeeStructures } from '@/lib/api/financial/fee-structure-pages';
import { FeeListNotice } from './FeeChoice';
import { listed, useFeeList, type FeeList } from './use-fee-choices';

// Draft create/update validate fee_structure_ids against active fee_structures,
// not the separate version IDs returned by the fee item list.
export function useFeeStructures(
  session: string,
  year: string | null,
  school: string | null,
  grade: string,
): FeeList {
  const list = useFeeList(session, year, fetchAllFeeStructures);
  return {
    ...list,
    rows: list.rows.filter((fee) =>
      fee.is_active && fee.academic_year_id === year &&
      (fee.organization_id === null || fee.organization_id === school) &&
      (!grade || !fee.grade_level_id || fee.grade_level_id === grade)
    ).map((fee) => ({
      id: fee.id,
      name: [fee.name, fee.grade_levels?.name, fee.amount].filter(Boolean).join(' · '),
    })),
  };
}

export function FeeStructurePicker({ list, value, onChange, error }: {
  list: FeeList;
  value: string[];
  onChange: (ids: string[]) => void;
  error?: string;
}) {
  const missing = list.status === 'ready' && value.some((id) => !listed(list, id));
  const names = new Map(list.rows.map((row) => [row.id, row.name]));
  return (
    <Stack spacing={1}>
      <Autocomplete
        multiple
        filterSelectedOptions
        id="fee-draft-fee-structures"
        options={list.rows.map((row) => row.id)}
        getOptionKey={(id) => id}
        getOptionLabel={(id) => names.get(id) ?? (list.status === 'loading' ? 'Loading…' : 'No longer available')}
        disabled={list.status !== 'ready' || (!value.length && !list.rows.length)}
        value={value}
        onChange={(_, ids) => onChange(ids)}
        renderInput={(params) => (
          <TextField
            {...params}
            label="Fee structures"
            error={Boolean(error) || missing}
            helperText={error ?? (missing ? 'Remove unavailable fees before saving.' : 'Choose one or more fees.')}
          />
        )}
      />
      <FeeListNotice list={list} label="Fee structures" />
    </Stack>
  );
}
