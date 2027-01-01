/** Feature 49 FR-021: the journey records of one school, paged. Online only. */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { listJourneyRecords } from '@/lib/api/alumni-journey-records';
import { JourneyRecordCard } from './JourneyRecordCard';
import { JourneyRecordForm } from './JourneyRecordForm';

export function JourneyRecords({ school }: { school: string }) {
  const [cursors, setCursors] = useState<string[]>([]);
  const after = cursors[cursors.length - 1];
  const query = useQuery({
    queryKey: ['alumni-journey-records', school, after ?? null],
    queryFn: () => listJourneyRecords(school, after),
    retry: false,
    gcTime: 0,
  });
  let body;
  if (query.isLoading) {
    body = <Typography color="text.secondary">Loading journey records…</Typography>;
  } else if (query.error) {
    body = (
      <Alert severity="info">
        Journey records are not available. Entering and reading them needs a stored grant at this
        school.
      </Alert>
    );
  } else {
    const page = query.data;
    body = (
      <>
        <JourneyRecordForm school={school} />
        {page?.data.map((record) => (
          <JourneyRecordCard key={record.id} school={school} record={record} />
        ))}
        <Box component="nav" aria-label="Record pages" sx={{ display: 'flex', gap: 2 }}>
          <Button
            variant="outlined"
            disabled={cursors.length === 0}
            onClick={() => setCursors((c) => c.slice(0, -1))}
          >
            Newer records
          </Button>
          <Button
            variant="outlined"
            disabled={!page?.next_cursor}
            onClick={() =>
              page?.next_cursor && setCursors((c) => [...c, page.next_cursor as string])
            }
          >
            Older records
          </Button>
        </Box>
      </>
    );
  }
  return (
    <Box
      component="section"
      aria-labelledby="records-heading"
      sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
    >
      <Typography id="records-heading" variant="h6" component="h2">
        Evidence records
      </Typography>
      {body}
    </Box>
  );
}
