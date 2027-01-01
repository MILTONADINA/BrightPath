/** Feature 30 FR-100 (/student/fees): the learner's own fee records. */
import { Box, Typography } from '@mui/material';
import { FeeRecords } from './FeeRecords';

export default function MyFeesPage() {
  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography variant="h4" component="h1">My fees</Typography>
      <FeeRecords childId={null} />
    </Box>
  );
}
