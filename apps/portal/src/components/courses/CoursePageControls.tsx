import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import { Button } from '@/components/ui/button';

interface CoursePageControlsProps {
  search?: string;
  page: number;
  total: number;
  hasMore: boolean;
  onSearchChange?: (value: string) => void;
  onPageChange: (page: number) => void;
}

export function CoursePageControls({
  search,
  page,
  total,
  hasMore,
  onSearchChange,
  onPageChange,
}: CoursePageControlsProps) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, my: 2 }}>
      {onSearchChange && (
        <TextField
          label="Search course code or name"
          value={search ?? ''}
          onChange={(event) => onSearchChange(event.target.value)}
          size="small"
        />
      )}
      <Box sx={{ ml: 'auto', fontSize: '0.875rem', color: 'text.secondary' }}>{total} matching courses</Box>
      <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</Button>
      <Button variant="outline" size="sm" disabled={!hasMore} onClick={() => onPageChange(page + 1)}>Next</Button>
    </Box>
  );
}
