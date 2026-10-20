import { Container, Typography, Box, Grid } from '@mui/material';
import EmailIcon from '@mui/icons-material/Email';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import AccessTimeIcon from '@mui/icons-material/AccessTime';

// LB-08 interim Option A: the contact form is paused and removed from the
// release build (BP-LEAD-CAPTURE-001 stays disabled). Email is the only
// contact path; this page collects nothing and makes no request.
export default function ContactPage() {
  return (
    <Box>
      {/* Hero — white */}
      <Box sx={{ bgcolor: '#FFFFFF', py: { xs: 8, md: 10 }, textAlign: 'center' }}>
        <Container maxWidth="md">
          <Typography variant="h1" sx={{ fontWeight: 800, mb: 2, letterSpacing: '-0.03em', color: '#0A0A0A', fontSize: { xs: '2.2rem', sm: '2.8rem', md: '3rem' } }}>
            Contact Us
          </Typography>
          <Typography variant="body1" sx={{ color: '#6B7280', fontSize: { xs: '1rem', md: '1.15rem' } }}>
            Have questions about BrightPath or early access? We would love to
            hear from you.
          </Typography>
        </Container>
      </Box>

      {/* Contact details — white */}
      <Container maxWidth="md" sx={{ py: { xs: 8, md: 10 } }}>
        <Grid container spacing={6} justifyContent="center">
          {/* Contact info sidebar */}
          <Grid size={{ xs: 12, md: 8 }}>
            <Box
              sx={{
                bgcolor: '#FFFFFF',
                border: '1px solid rgba(0,0,0,0.08)',
                borderRadius: 2,
                p: 3,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <Typography variant="h2" sx={{ fontWeight: 700, color: '#0A0A0A', mb: 1, fontSize: { xs: '1.5rem', md: '1.75rem' } }}>
                Get in touch
              </Typography>

              <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                <EmailIcon aria-hidden="true" sx={{ color: '#0A0A0A', mt: 0.3 }} />
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#0A0A0A', mb: 0.5 }}>
                    Email
                  </Typography>
                  <Typography
                    component="a"
                    href="mailto:miltonadina@gmail.com"
                    variant="body2"
                    sx={{
                      color: '#6B7280',
                      textDecoration: 'none',
                      '&:hover': { color: '#0A0A0A' },
                    }}
                  >
                    miltonadina@gmail.com
                  </Typography>
                </Box>
              </Box>

              <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                <LocationOnIcon aria-hidden="true" sx={{ color: '#0A0A0A', mt: 0.3 }} />
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#0A0A0A', mb: 0.5 }}>
                    Early access
                  </Typography>
                  <Typography variant="body2" sx={{ color: '#6B7280' }}>
                    By agreement with each participating school
                  </Typography>
                </Box>
              </Box>

              <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                <AccessTimeIcon aria-hidden="true" sx={{ color: '#0A0A0A', mt: 0.3 }} />
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#0A0A0A', mb: 0.5 }}>
                    Replies
                  </Typography>
                  <Typography variant="body2" sx={{ color: '#6B7280' }}>
                    We read every message and reply by email
                  </Typography>
                </Box>
              </Box>
            </Box>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}
