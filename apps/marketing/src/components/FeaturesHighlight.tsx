import { Box, Typography, Container, Grid } from '@mui/material';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import AssessmentIcon from '@mui/icons-material/Assessment';
import PaymentsIcon from '@mui/icons-material/Payments';
import ForumIcon from '@mui/icons-material/Forum';
import AccountTreeIcon from '@mui/icons-material/AccountTree';
import CloudOffIcon from '@mui/icons-material/CloudOff';

const features = [
  { title: 'Attendance', desc: 'Record and review attendance in the connected web portal.', icon: EventAvailableIcon },
  { title: 'Grades & Reports', desc: 'Grade entry, report cards, transcripts — automated for every term.', icon: AssessmentIcon },
  { title: 'Fee Collection', desc: 'M-Pesa, Airtel Money, MTN MoMo, bank transfer, and card payments.', icon: PaymentsIcon },
  { title: 'Communication', desc: 'SMS, WhatsApp, in-app messaging to parents and staff.', icon: ForumIcon },
  { title: 'Multi-School Networks', desc: 'Manage 1 school or 100. Group analytics, shared billing, central admin.', icon: AccountTreeIcon },
  { title: 'Offline Mobile', desc: 'Coming Soon — offline daily workflows are planned for the native mobile apps.', icon: CloudOffIcon },
];

export default function FeaturesHighlight() {
  return (
    <Box sx={{ bgcolor: '#F8F9FA', py: { xs: 8, md: 10 } }}>
      <Container maxWidth="lg">
        <Typography
          variant="h2"
          sx={{ fontWeight: 700, textAlign: 'center', mb: 1.5, color: '#0A0A0A', fontSize: { xs: '1.75rem', md: '2.25rem' } }}
        >
          Everything Your School Needs
        </Typography>
        <Typography
          variant="body1"
          sx={{ textAlign: 'center', mb: 6, color: '#6B7280', maxWidth: 500, mx: 'auto' }}
        >
          Powerful tools designed for the realities of African education.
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
