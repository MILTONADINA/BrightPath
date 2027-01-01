/** The rest of a linkage-review list: the next page, and a capped scan. */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { EmploymentErrorAlert } from './EmploymentStatePanels';
import type { ReviewSource } from './LinkageReview';

export function LinkageMore<T>({ source, what }: { source: ReviewSource<T>; what: string }) {
  if (source.status !== 'ready') return null;
  return (
    <>
      {source.truncated && (
        <Alert severity="warning" role="note">
          This school has more records than one review can read, so not every staff record was compared.
        </Alert>
      )}
      {source.moreError && <EmploymentErrorAlert error={source.moreError} />}
      {source.onMore && (
        <Box>
          <Button onClick={source.onMore} disabled={source.loadingMore} sx={{ minHeight: 48 }}>
            Load more {what}
          </Button>
        </Box>
      )}
    </>
  );
}
