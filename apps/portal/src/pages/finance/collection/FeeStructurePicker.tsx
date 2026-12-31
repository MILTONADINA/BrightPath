import Autocomplete from '@mui/material/Autocomplete';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useCallback } from 'react';
import { readFeeChoices } from './fee-choices-api';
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
  const load = useCallback(async (parameter: string) => {
    const [id, chosen] = JSON.parse(parameter) as [string, string];
    return (await readFeeChoices(session, id, chosen)).fee_structures;
  }, [session]);
  const list = useFeeList(
    session,
    year === null ? null : JSON.stringify([school ?? '', year]),
    load,
  );
  return {
    ...list,
    rows: list.rows.filter((fee) =>
      fee.is_active && fee.academic_year_id === year &&
      (!grade || !fee.grade_level_id || fee.grade_level_id === grade)
    ).map((fee) => ({
      id: fee.id,
      name: [fee.name, fee.grade_name].filter(Boolean).join(' · '),
    })),
  };
}

export function useFeeItems(
  session: string,
  year: string | null,
  school: string | null,
  grade: string,
): FeeList {
  const load = useCallback(async (parameter: string) => {
    const [id, chosen] = JSON.parse(parameter) as [string, string];
    return (await readFeeChoices(session, id, chosen)).fee_items;
  }, [session]);
  const list = useFeeList(
    session,
    year === null || !school ? null : JSON.stringify([school, year]),
    load,
  );
  return {
    ...list,
    rows: list.rows.filter((fee) =>
      fee.academic_year_id === year && (!grade || fee.grade_level_id === grade)
    ).map((fee) => ({
      id: fee.id,
      name: [fee.name, fee.grade_name].filter(Boolean).join(' · '),
    })),
  };
}

export function FeeStructurePicker({ list, value, onChange, error, label = 'Fee structures' }: {
  label?: 'Fee structures' | 'Fee items';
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
        id={`fee-draft-${label.toLowerCase().replace(' ', '-')}`}
        options={list.rows.map((row) => row.id)}
        getOptionKey={(id) => id}
        getOptionLabel={(id) => names.get(id) ?? (list.status === 'loading' ? 'Loading…' : 'No longer available')}
        disabled={list.status !== 'ready' || (!value.length && !list.rows.length)}
        value={value}
        onChange={(_, ids) => onChange(ids)}
        renderInput={(params) => (
          <TextField
            {...params}
            label={label}
            error={Boolean(error) || missing}
            helperText={error ?? (missing ? 'Remove unavailable fees before saving.' : 'Choose one or more fees.')}
          />
        )}
      />
      <FeeListNotice list={list} label={label} />
    </Stack>
  );
}
