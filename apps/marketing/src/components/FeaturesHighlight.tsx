import { Box, Typography, Container, Grid } from '@mui/material';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import AssessmentIcon from '@mui/icons-material/Assessment';
import PaymentsIcon from '@mui/icons-material/Payments';
import SettingsIcon from '@mui/icons-material/Settings';
import ManageAccountsIcon from '@mui/icons-material/ManageAccounts';
import ScheduleIcon from '@mui/icons-material/Schedule';

// Claims follow the draft release profile under INV-TRUTH-028
// (docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md).
const features = [
  { title: 'Attendance', desc: 'Take registers in the web portal; every learner is marked deliberately.', icon: EventAvailableIcon },
  { title: 'Grades', desc: 'Assessments, grade entry and approval before publication.', icon: AssessmentIcon },
  { title: 'Fees', desc: 'Invoices, plus manual records of cash and bank payments.', icon: PaymentsIcon },
  { title: 'School Setup', desc: 'Years, terms, classes, subjects and staff assignments.', icon: SettingsIcon },
  { title: 'Staff Access', desc: 'Staff accounts with role-based access.', icon: ManageAccountsIcon },
  { title: 'Planned', desc: 'Mobile apps, offline work, online payments and messaging are planned and not yet available.', icon: ScheduleIcon },
];

export default function FeaturesHighlight() {
  return (
    <Box sx={{ bgcolor: '#F8F9FA', py: { xs: 8, md: 10 } }}>
      <Container maxWidth="lg">
        <Typography
          variant="h2"
          sx={{ fontWeight: 700, textAlign: 'center', mb: 1.5, color: '#0A0A0A', fontSize: { xs: '1.75rem', md: '2.25rem' } }}
        >
          What the First Release Covers
        </Typography>
        <Typography
          variant="body1"
          sx={{ textAlign: 'center', mb: 6, color: '#6B7280', maxWidth: 500, mx: 'auto' }}
        >
          Designed for the daily work of a school, starting with the web portal.
        </Typography>
        <Grid container spacing={3}>
          {features.map((feature) => {
            const IconComponent = feature.icon;
            return (
              <Grid size={{ xs: 12, sm: 6, md: 4 }} key={feature.title}>
                <Box
                  sx={{
                    p: 3,
                    border: '1px solid',
                    borderColor: 'rgba(0,0,0,0.08)',
                    borderRadius: 2,
                    height: '100%',
                    bgcolor: '#FFFFFF',
                    transition: 'border-color 0.2s',
                    '&:hover': { borderColor: 'rgba(0,0,0,0.2)' },
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
                    <IconComponent aria-hidden="true" sx={{ color: '#0A0A0A', fontSize: 28 }} />
                    <Typography variant="h3" sx={{ fontWeight: 600, color: '#0A0A0A', fontSize: '1.1rem' }}>{feature.title}</Typography>
                  </Box>
                  <Typography variant="body2" sx={{ color: '#6B7280' }}>{feature.desc}</Typography>
                </Box>
              </Grid>
            );
          })}
        </Grid>
      </Container>
    </Box>
  );
}
