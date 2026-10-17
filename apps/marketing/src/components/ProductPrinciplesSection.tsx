import { Box, Typography, Container, Grid, Card, CardContent } from '@mui/material';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import HubIcon from '@mui/icons-material/Hub';
import LanguageIcon from '@mui/icons-material/Language';

const operatingPrinciples = [
  {
    title: 'Institution boundaries',
    description:
      'Tenant context and role checks keep each institution’s workflows scoped to its authorised users.',
    icon: AdminPanelSettingsIcon,
  },
  {
    title: 'Connected workflows',
    description:
      'Academic, finance, communication, and administration features use one backend contract.',
    icon: HubIcon,
  },
  {
    title: 'Web portal first',
    description:
      'The first release is a web portal used in a browser with an internet connection. Native mobile apps are planned.',
    icon: LanguageIcon,
  },
];

export default function ProductPrinciplesSection() {
  return (
    <Box sx={{ bgcolor: '#F8F9FA', py: { xs: 8, md: 10 } }}>
      <Container maxWidth="lg">
        <Typography
          variant="h2"
          sx={{ fontWeight: 700, textAlign: 'center', mb: 2, color: '#0A0A0A', fontSize: { xs: '1.75rem', md: '2.25rem' } }}
        >
          How BrightPath Is Designed
        </Typography>
        <Typography
          variant="body1"
          sx={{ textAlign: 'center', mb: 6, maxWidth: 600, mx: 'auto', color: '#6B7280' }}
        >
          A clear view of the current product surfaces and operating model.
        </Typography>
        <Grid container spacing={3}>
          {operatingPrinciples.map((principle) => {
            const Icon = principle.icon;
            return (
              <Grid size={{ xs: 12, md: 4 }} key={principle.title}>
                <Card
                  sx={{
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    borderRadius: 2,
                    bgcolor: '#FFFFFF',
                    border: '1px solid rgba(0,0,0,0.08)',
                    boxShadow: 'none',
                    transition: 'border-color 0.2s',
                    '&:hover': { borderColor: 'rgba(0,0,0,0.2)' },
                  }}
                >
                  <CardContent sx={{ flexGrow: 1, p: 3 }}>
                    <Icon aria-hidden="true" sx={{ color: '#0A0A0A', fontSize: 32, mb: 1 }} />
                    <Typography
                      variant="h3"
                      sx={{ mb: 1, fontSize: '1.1rem', fontWeight: 600, color: '#0A0A0A' }}
                    >
                      {principle.title}
                    </Typography>
                    <Typography variant="body2" sx={{ color: '#6B7280' }}>
                      {principle.description}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      </Container>
    </Box>
  );
}
