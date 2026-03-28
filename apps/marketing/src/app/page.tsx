import { Box, Typography, Button, Container, Grid } from '@mui/material';

export default function HomePage() {
  return (
    <Box>
      {/* Hero Section */}
      <Box sx={{ bgcolor: 'primary.main', color: 'white', py: { xs: 8, md: 12 }, textAlign: 'center' }}>
        <Container maxWidth="md">
          <Typography variant="h2" sx={{ fontWeight: 700, mb: 2, fontSize: { xs: '2rem', md: '3rem' } }}>
            School Management for Africa
          </Typography>
          <Typography variant="h5" sx={{ mb: 4, opacity: 0.9, fontSize: { xs: '1rem', md: '1.25rem' } }}>
            One platform for pre-primary through university. Attendance, grades, fees, messaging — designed for African schools.
          </Typography>
          <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button variant="contained" size="large" sx={{ bgcolor: 'white', color: 'primary.main', '&:hover': { bgcolor: 'grey.100' } }} href="https://bright-path-ten.vercel.app/auth">
              Start Free Trial
            </Button>
            <Button variant="outlined" size="large" sx={{ borderColor: 'white', color: 'white' }} href="#pricing">
              See Pricing
            </Button>
          </Box>
        </Container>
      </Box>

      {/* Features */}
      <Container maxWidth="lg" sx={{ py: { xs: 6, md: 10 } }}>
        <Typography variant="h3" sx={{ fontWeight: 700, textAlign: 'center', mb: 6 }}>
          Everything Your School Needs
        </Typography>
        <Grid container spacing={4}>
          {[
            { title: 'Attendance', desc: 'Mark attendance in seconds. Works offline on any Android phone.' },
            { title: 'Grades & Reports', desc: 'Grade entry, report cards, transcripts — automated for every term.' },
            { title: 'Fee Collection', desc: 'M-Pesa, Airtel Money, MTN MoMo, bank transfer, and card payments.' },
            { title: 'Communication', desc: 'SMS, WhatsApp, in-app messaging to parents and staff.' },
            { title: 'Multi-School Networks', desc: 'Manage 1 school or 100. Group analytics, shared billing, central admin.' },
            { title: 'Offline-First', desc: 'Designed for unreliable connectivity. Sync when connected.' },
          ].map((feature) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={feature.title}>
              <Box sx={{ p: 3, border: 1, borderColor: 'divider', borderRadius: 2, height: '100%' }}>
                <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>{feature.title}</Typography>
                <Typography variant="body2" color="text.secondary">{feature.desc}</Typography>
              </Box>
            </Grid>
          ))}
        </Grid>
      </Container>

      {/* CTA */}
      <Box sx={{ bgcolor: 'grey.50', py: { xs: 6, md: 10 }, textAlign: 'center' }}>
        <Container maxWidth="sm">
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 2 }}>Ready to get started?</Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
            Join thousands of African schools using BrightPath.
          </Typography>
          <Button variant="contained" size="large" href="https://bright-path-ten.vercel.app/auth">
            Start Your Free Trial
          </Button>
        </Container>
      </Box>

      {/* Footer */}
      <Box sx={{ borderTop: 1, borderColor: 'divider', py: 4, textAlign: 'center' }}>
        <Container>
          <Typography variant="body2" color="text.secondary">
            Built for African education. &copy; {new Date().getFullYear()} BrightPath.
          </Typography>
        </Container>
      </Box>
    </Box>
  );
}
