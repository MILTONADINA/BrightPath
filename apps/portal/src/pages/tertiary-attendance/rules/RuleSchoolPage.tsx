/** The frame of both screens: heading, connection, and the one acting school. */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useActingSchool } from '@/pages/academic/enrolment/useActingSchool';
import { AcademicOfflineBanner } from '@/pages/academic/versions/AcademicVersionStates';
import { useOnline } from '@/pages/academic/versions/academic-version-helpers';

export function RuleSchoolPage({
  title,
  children,
}: {
  title: string;
  children: (school: string, online: boolean) => ReactNode;
}) {
  const online = useOnline();
  const { organizationId } = useActingSchool();
  return (
    <Box component="main" aria-labelledby="rule-page-title" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id="rule-page-title" variant="h4" component="h1" gutterBottom>
        {title}
      </Typography>
      <AcademicOfflineBanner online={online} />
      {organizationId ? (
        // Keyed by school: nothing typed or listed for one school reaches another.
        <Box key={organizationId}>{children(organizationId, online)}</Box>
      ) : (
        <Alert severity="info">No school is selected for this account.</Alert>
      )}
    </Box>
  );
}
