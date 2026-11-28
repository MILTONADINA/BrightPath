/**
 * Keyset-paginated list read for the activity panels (feature 03 API
 * Requirements: `limit` <= 100, `has_more`, `next_cursor`). One bounded page
 * is fetched at a time; the panel never renders an unbounded roster.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';

export function CursorPager(props: {
  pageNumber: number;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
}) {
  if (!props.hasPrevious && !props.hasNext) return null;
  return (
    <Box
      component="nav"
      aria-label={`Page ${props.pageNumber}`}
      sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, p: 2 }}
    >
      <Button size="small" onClick={props.onPrevious} disabled={!props.hasPrevious}>
        Previous page
      </Button>
      <Button size="small" onClick={props.onNext} disabled={!props.hasNext}>
        Next page
      </Button>
    </Box>
  );
}
