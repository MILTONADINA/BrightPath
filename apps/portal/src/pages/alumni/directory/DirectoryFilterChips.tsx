// Feature 45 directory filters (FR-001, FR-002). A filter input exists ONLY
// for a field the server says the caller may filter on; with no server signal
// there are no inputs at all (deny by default). There is no free-text box and
// no contact-point (email/phone) input anywhere.

import { Autocomplete, Box, Button, Chip, Stack, TextField, Typography } from '@mui/material';
import {
  ALUMNI_DIRECTORY_MAX_VALUE_LENGTH,
  ALUMNI_DIRECTORY_MAX_VALUES_PER_FILTER,
  type AlumniDirectoryFilterField,
  type AlumniDirectoryFilters,
} from '@/lib/api/alumni-directory';
import { DIRECTORY_TARGET_SX, DIRECTORY_TEXT, directoryFieldLabel } from './directory-ui.helpers';

export interface DirectoryFilterChipsProps {
  allowed: readonly AlumniDirectoryFilterField[];
  draft: AlumniDirectoryFilters;
  onDraftChange: (next: AlumniDirectoryFilters) => void;
  onApply: () => void;
  disabled: boolean;
}

function cleanValues(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const v = raw.trim().slice(0, ALUMNI_DIRECTORY_MAX_VALUE_LENGTH);
    if (!v || seen.has(v.toLowerCase())) continue;
    seen.add(v.toLowerCase());
    out.push(v);
  }
  return out.slice(0, ALUMNI_DIRECTORY_MAX_VALUES_PER_FILTER);
}

export function DirectoryFilterChips({
  allowed,
  draft,
  onDraftChange,
  onApply,
  disabled,
}: DirectoryFilterChipsProps) {
  if (allowed.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary" data-testid="directory-filters-denied">
        {DIRECTORY_TEXT.noFilters}
      </Typography>
    );
  }
  return (
    <Box
      component="form"
      aria-label="Directory filters"
      data-testid="directory-filters"
      onSubmit={(e) => {
        e.preventDefault();
        onApply();
      }}
    >
      <Stack spacing={2}>
        {allowed.map((field) => {
          const label = directoryFieldLabel(field);
          const values = draft[field] ?? [];
          return (
            <Autocomplete<string, true, false, true>
              key={field}
              multiple
              freeSolo
              options={[]}
              value={values}
              disabled={disabled}
              onChange={(_e, next) => onDraftChange({ ...draft, [field]: cleanValues(next) })}
              renderValue={(selected, getItemProps) =>
                selected.map((option, index) => {
                  const { key, ...itemProps } = getItemProps({ index });
                  return <Chip key={key} label={option} {...itemProps} sx={{ minHeight: 32 }} />;
                })
              }
              renderInput={(params) => (
                <TextField
                  {...params}
                  label={label}
                  helperText={`Type a value and press Enter. Up to ${ALUMNI_DIRECTORY_MAX_VALUES_PER_FILTER} values.`}
                  slotProps={{
                    htmlInput: { ...params.inputProps, maxLength: ALUMNI_DIRECTORY_MAX_VALUE_LENGTH },
                  }}
                  sx={{ '& .MuiInputBase-root': { minHeight: 48 } }}
                />
              )}
            />
          );
        })}
        <Stack direction="row" spacing={1}>
          <Button type="submit" variant="contained" disabled={disabled} sx={DIRECTORY_TARGET_SX}>
            Search
          </Button>
          <Button
            type="button"
            disabled={disabled}
            onClick={() => onDraftChange({})}
            sx={DIRECTORY_TARGET_SX}
          >
            Clear filters
          </Button>
        </Stack>
      </Stack>
    </Box>
  );
}
