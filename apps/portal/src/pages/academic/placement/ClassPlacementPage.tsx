/**
 * Class Placement (feature 96 FR-013.d): link a cohort to a class, place a
 * learner into a cohort, and see who is placed where. It reuses the link panel
 * and the enrolment form; every choice comes from a server list.
 */
import { useQuery } from '@tanstack/react-query';
import { Box, Typography } from '@mui/material';
import { academicFailure, fetchCohorts } from '@/lib/api/academic-versions';
import { useOnline } from '../versions/academic-version-helpers';
import { AcademicFailureNotice, AcademicLoading, AcademicOfflineBanner } from '../versions/AcademicVersionStates';
import { CohortEnrolSection } from '../enrolment/CohortEnrolSection';
import { CohortLinkSection } from '../enrolment/CohortLinkSection';
import { CohortClass } from './CohortClass';

export default function ClassPlacementPage() {
  const online = useOnline();
  const cohorts = useQuery({
    queryKey: ['academic-cohorts', 'placement'],
    queryFn: () => fetchCohorts(),
    enabled: online,
    retry: false,
  });
  return (
    <Box component="main" aria-labelledby="class-placement-title" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id="class-placement-title" variant="h4" component="h1" gutterBottom>
        Class placement
      </Typography>
      <AcademicOfflineBanner online={online} />
      {cohorts.isLoading && <AcademicLoading label="Loading cohorts" />}
      {cohorts.isError && <AcademicFailureNotice failure={academicFailure(cohorts.error)} />}
      <CohortLinkSection online={online} startOpen />
      {cohorts.isSuccess && (
        <CohortEnrolSection
          cohorts={cohorts.data.data}
          online={online}
          renderClass={(cohortId, school) => <CohortClass cohortId={cohortId} school={school} online={online} />}
        />
      )}
    </Box>
  );
}
