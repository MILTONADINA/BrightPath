import Link from 'next/link';
import { Box, Container, Typography, Grid } from '@mui/material';

export default function Footer() {
  return (
    <Box
      component="footer"
      sx={{ bgcolor: '#0A0A0A', py: { xs: 5, md: 7 } }}
    >
      <Container maxWidth="lg">
        <Grid container spacing={4}>
          {/* Product */}
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: '#FFFFFF' }}>
              Product
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Link href="/" style={{ textDecoration: 'none' }}>
                <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.55)', '&:hover': { color: '#FFFFFF' } }}>
                  Home
                </Typography>
              </Link>
              <Link href="/features" style={{ textDecoration: 'none' }}>
                <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.55)', '&:hover': { color: '#FFFFFF' } }}>
                  Features
                </Typography>
              </Link>
              <Link href="/pricing" style={{ textDecoration: 'none' }}>
                <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.55)', '&:hover': { color: '#FFFFFF' } }}>
                  Pricing
                </Typography>
              </Link>
            </Box>
          </Grid>

          {/* Legal */}
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: '#FFFFFF' }}>
              Legal
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Link href="/privacy" style={{ textDecoration: 'none' }}>
                <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.55)', '&:hover': { color: '#FFFFFF' } }}>
                  Privacy Policy
                </Typography>
              </Link>
              <Link href="/terms" style={{ textDecoration: 'none' }}>
                <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.55)', '&:hover': { color: '#FFFFFF' } }}>
                  Terms of Service
                </Typography>
              </Link>
            </Box>
          </Grid>

          {/* Contact */}
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: '#FFFFFF' }}>
              Contact
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography
                component="a"
                href="mailto:support@brightpath.school"
                variant="body2"
                sx={{ color: 'rgba(255,255,255,0.55)', textDecoration: 'none', '&:hover': { color: '#FFFFFF' } }}
              >
                support@brightpath.school
              </Typography>
              <Link href="/contact" style={{ textDecoration: 'none' }}>
                <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.55)', '&:hover': { color: '#FFFFFF' } }}>
                  Contact Form
                </Typography>
              </Link>
            </Box>
          </Grid>

          {/* Mobile App */}
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: '#FFFFFF' }}>
              Mobile App
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography
                component="a"
                href="https://play.google.com/store/apps/details?id=school.brightpath.brightpath"
                variant="body2"
                sx={{ color: 'rgba(255,255,255,0.55)', textDecoration: 'none', '&:hover': { color: '#FFFFFF' } }}
              >
                Google Play
              </Typography>
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.3)' }}>
                App Store (Coming Soon)
              </Typography>
            </Box>
          </Grid>

          {/* Social */}
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: '#FFFFFF' }}>
              Follow Us
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.3)' }}>
                X (Coming Soon)
              </Typography>
              <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.3)' }}>
                LinkedIn (Coming Soon)
              </Typography>
            </Box>
          </Grid>
        </Grid>

        <Typography
          variant="body2"
          sx={{
            mt: 5,
            pt: 4,
            borderTop: '1px solid rgba(255,255,255,0.1)',
            textAlign: 'center',
            color: 'rgba(255,255,255,0.4)',
          }}
        >
          &copy; 2026 BrightPath. All rights reserved.
        </Typography>
      </Container>
    </Box>
  );
}
