/** /admin/conduct/my-safety-measures: only the reader's own responsibilities. */
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { fetchMySafetyMeasures } from '@/lib/api/disciplinary/conduct-authority';
import { AssignmentList } from './AssignmentList';

export default function MySafetyMeasuresPage() {
  const { user, getCurrentOrganizationId } = useAuth();
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, display: 'grid', gap: 2 }}>
      <Typography component="h1" variant="h5">
        My safety measures
      </Typography>
      {/* Keyed by person and school: no list crosses a switch of either. */}
      <AssignmentList
        queryKey={['conduct-my-safety-measures', user?.id ?? null, getCurrentOrganizationId()]}
        fetchPage={fetchMySafetyMeasures}
        empty="No safety measure is assigned to you."
      />
    </Box>
  );
}
