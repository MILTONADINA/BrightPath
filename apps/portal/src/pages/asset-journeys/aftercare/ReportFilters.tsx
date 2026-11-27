/** US-58.5 report filters: as-of date, class, school and currency. */
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { fetchAssetCategories } from '@/lib/api/assets';

export interface ReportFilterValues {
  asOfDate: string;
  categoryId: string;
  organizationId: string;
  currency: string;
}

export function ReportFilters({
  value,
  schools,
  onChange,
}: {
  value: ReportFilterValues;
  /** Schools the caller may report on; today only the signed-in leaf. */
  schools: Array<{ id: string; label: string }>;
  onChange: (next: ReportFilterValues) => void;
}) {
  const categories = useQuery({
    queryKey: ['asset-journeys', 'report-categories'],
    queryFn: fetchAssetCategories,
    retry: false,
    staleTime: 5 * 60_000,
  });
  const set = (patch: Partial<ReportFilterValues>) => onChange({ ...value, ...patch });
  const classes = Array.isArray(categories.data) ? categories.data : [];

  return (
    <Box
      component="fieldset"
      aria-label="Report filters"
      sx={{ border: 0, p: 0, m: 0, display: 'flex', gap: 2, flexWrap: 'wrap' }}
    >
      <TextField
        type="date"
        label="As of (end of day, UTC)"
        value={value.asOfDate}
        onChange={(e) => set({ asOfDate: e.target.value })}
        InputLabelProps={{ shrink: true }}
        helperText="Leave empty for now"
      />
      <TextField
        select
        label="Asset class"
        value={value.categoryId}
        onChange={(e) => set({ categoryId: e.target.value })}
        sx={{ minWidth: 200 }}
        helperText={categories.isError ? 'Classes could not be loaded; showing all.' : ' '}
      >
        <MenuItem value="">All classes</MenuItem>
        {classes.map((c) => (
          <MenuItem key={c.id} value={c.id}>
            {c.category_name}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        select
        label="School"
        value={value.organizationId}
        onChange={(e) => set({ organizationId: e.target.value })}
        sx={{ minWidth: 200 }}
        helperText=" "
      >
        {schools.map((s) => (
          <MenuItem key={s.id} value={s.id}>
            {s.label}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        label="Currency"
        value={value.currency}
        onChange={(e) => set({ currency: e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) })}
        helperText="Valuation only; the register always lists every currency"
      />
    </Box>
  );
}
