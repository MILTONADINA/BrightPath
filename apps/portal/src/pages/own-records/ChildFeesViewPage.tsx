/**
 * Feature 30 FR-100 (/parent/child-fees): a guardian picks a child from the
 * server's list of live links, then reads that child's fee records.
 */
import { useState } from 'react';
import { Alert, Box, Button, CircularProgress, MenuItem, TextField, Typography } from '@mui/material';
import type { OwnChild } from '@/lib/api/own-records';
import { FeeRecords } from './FeeRecords';
import { isOwnRecordRefused } from './ownRecordError';
import { useOwnRecordPages } from './useOwnRecordPages';

export default function ChildFeesViewPage() {
  const { query, items } = useOwnRecordPages<OwnChild>('/own-records/children');
  const [picked, setPicked] = useState('');
  // Only a child of the current list can be read; a single child needs no pick.
  const childId = items.length === 1 ? items[0].id : (items.find((child) => child.id === picked)?.id ?? null);

  let body;
  if (query.isLoading) body = <CircularProgress aria-label="Loading children" />;
  else if (query.isError && isOwnRecordRefused(query.error)) {
    body = <Alert severity="info">These records are not available to you.</Alert>;
  } else if (query.isError) {
    body = (
      <Alert severity="error" action={<Button onClick={() => void query.refetch()}>Retry</Button>}>
        Your children could not be loaded.
      </Alert>
    );
  } else if (items.length === 0) body = <Typography>No child is linked to your account.</Typography>;
  else {
    body = (
      <>
        <TextField select label="Child" value={childId ?? ''} onChange={(event) => setPicked(event.target.value)}>
          {items.map((child) => (
            <MenuItem key={child.id} value={child.id}>{`${child.display_name} (${child.admission_number})`}</MenuItem>
          ))}
        </TextField>
        {query.hasNextPage && (
          <Button onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage} sx={{ alignSelf: 'flex-start' }}>
            Load more children
          </Button>
        )}
        {childId && <FeeRecords key={childId} childId={childId} />}
      </>
    );
  }

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography variant="h4" component="h1">Children&apos;s fees</Typography>
      {body}
    </Box>
  );
}
