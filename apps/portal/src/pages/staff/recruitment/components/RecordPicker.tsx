/**
 * Picks one stored record from a keyset list of at most 100 per page, so no
 * reference is typed or pasted. Turning the page clears the choice: a value
 * that is not on screen is never sent.
 */
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import type { RecruitmentPage } from '@/lib/api/recruitment';
import { CursorPager } from './CursorPager';
import { RecruitmentStatusGate } from './RecruitmentStatus';
import { useCursorStack } from './useCursorStack';

interface Props<T> {
  label: string;
  queryKey: readonly unknown[];
  load: (after: string | undefined) => Promise<RecruitmentPage<T>>;
  optionLabel: (row: T) => string;
  value: string | null;
  onChange: (id: string | null) => void;
  emptyText: string;
}

export function RecordPicker<T extends { id: string }>({
  label, queryKey, load, optionLabel, value, onChange, emptyText,
}: Props<T>) {
  const pages = useCursorStack();
  const list = useQuery({
    queryKey: [...queryKey, pages.after ?? null],
    queryFn: () => load(pages.after),
  });
  const rows = list.data?.data ?? [];
  const onScreen = rows.some((row) => row.id === value);
  return (
    <RecruitmentStatusGate
      loading={list.isLoading}
      error={list.error}
      empty={rows.length === 0}
      emptyText={emptyText}
      onRetry={() => { void list.refetch(); }}
    >
      <Box sx={{ pt: 1 }}>
        <TextField
          select
          fullWidth
          label={label}
          value={onScreen ? value : ''}
          onChange={(event) => onChange(event.target.value)}
        >
          {rows.map((row) => <MenuItem key={row.id} value={row.id}>{optionLabel(row)}</MenuItem>)}
        </TextField>
        {(pages.pageNumber > 1 || list.data?.has_more) && (
          <CursorPager
            pageNumber={pages.pageNumber}
            hasMore={Boolean(list.data?.has_more)}
            onPrevious={() => { onChange(null); pages.previous(); }}
            onNext={() => { onChange(null); pages.next(list.data?.next_after ?? null); }}
          />
        )}
      </Box>
    </RecruitmentStatusGate>
  );
}
