/** Who is responsible for which learner's measure; either named person ends it. */
import Typography from '@mui/material/Typography';
import { endResponsibility, fetchResponsibilities } from '@/lib/api/disciplinary/conduct-authority';
import { AssignmentList } from './AssignmentList';

export function ResponsibilitiesPanel({ schoolId }: { schoolId: string }) {
  return (
    <>
      <Typography component="h2" variant="h6">
        Safety responsibilities
      </Typography>
      <AssignmentList
        queryKey={['conduct-responsibilities', schoolId]}
        fetchPage={(after) => fetchResponsibilities(schoolId, after)}
        empty="Nobody is assigned yet."
        act={{
          label: 'End',
          allowed: () => true,
          run: (row, body) => endResponsibility(schoolId, row.id, body),
        }}
      />
    </>
  );
}
