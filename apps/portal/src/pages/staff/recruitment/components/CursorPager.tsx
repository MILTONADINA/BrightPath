import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';

interface Props {
  pageNumber: number;
  hasMore: boolean;
  onPrevious: () => void;
  onNext: () => void;
}

/** Previous/next controls for a keyset list; "more" is declared by the server, never guessed. */
export function CursorPager({ pageNumber, hasMore, onPrevious, onNext }: Props) {
  return (
    <Box component="nav" aria-label="Pages" sx={{ display: 'flex', alignItems: 'center', gap: 1, justifyContent: 'flex-end', mt: 1 }}>
      <Button size="small" onClick={onPrevious} disabled={pageNumber <= 1}>Previous</Button>
      <Typography variant="body2" aria-live="polite">Page {pageNumber}{hasMore ? '' : ' (last)'}</Typography>
      <Button size="small" onClick={onNext} disabled={!hasMore}>Next</Button>
    </Box>
  );
}
