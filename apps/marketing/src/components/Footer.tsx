import Link from 'next/link';
import { Box, Container, Typography, Grid } from '@mui/material';

export default function Footer() {
  return (
    <Box
      component="footer"
      sx={{ bgcolor: '#F8F9FA', py: { xs: 5, md: 7 }, borderTop: '1px solid rgba(0,0,0,0.08)' }}
    >
      <Container maxWidth="lg">
        <Grid container spacing={4}>
          {/* Product */}
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: '#0A0A0A' }}>
              Product
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Link href="/" style={{ textDecoration: 'none' }}>
                <Typography variant="body2" sx={{ color: '#6B7280', '&:hover': { color: '#0A0A0A' } }}>
                  Home
                </Typography>
              </Link>
              <Link href="/features" style={{ textDecoration: 'none' }}>
                <Typography variant="body2" sx={{ color: '#6B7280', '&:hover': { color: '#0A0A0A' } }}>
                  Features
                </Typography>
              </Link>
              <Link href="/pricing" style={{ textDecoration: 'none' }}>
                <Typography variant="body2" sx={{ color: '#6B7280', '&:hover': { color: '#0A0A0A' } }}>
                  Pricing
                </Typography>
              </Link>
            </Box>
          </Grid>

          {/* Legal */}
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: '#0A0A0A' }}>
              Legal
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Link href="/privacy" style={{ textDecoration: 'none' }}>
                <Typography variant="body2" sx={{ color: '#6B7280', '&:hover': { color: '#0A0A0A' } }}>
                  Privacy Policy
                </Typography>
              </Link>
              <Link href="/terms" style={{ textDecoration: 'none' }}>
                <Typography variant="body2" sx={{ color: '#6B7280', '&:hover': { color: '#0A0A0A' } }}>
                  Terms of Service
                </Typography>
              </Link>
            </Box>
          </Grid>

          {/* Contact */}
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: '#0A0A0A' }}>
              Contact
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography
                component="a"
                href="mailto:support@brightpath.school"
                variant="body2"
                sx={{ color: '#6B7280', textDecoration: 'none', '&:hover': { color: '#0A0A0A' } }}
              >
                support@brightpath.school
              </Typography>
              <Link href="/contact" style={{ textDecoration: 'none' }}>
                <Typography variant="body2" sx={{ color: '#6B7280', '&:hover': { color: '#0A0A0A' } }}>
                  Contact Form
                </Typography>
              </Link>
            </Box>
          </Grid>

          {/* Mobile App */}
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: '#0A0A0A' }}>
              Mobile App
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography
                component="a"
                href="https://play.google.com/store/apps/details?id=school.brightpath.brightpath"
                variant="body2"
                sx={{ color: '#6B7280', textDecoration: 'none', '&:hover': { color: '#0A0A0A' } }}
              >
                Google Play
              </Typography>
              <Typography variant="body2" sx={{ color: 'rgba(0,0,0,0.3)' }}>
                App Store (Coming Soon)
              </Typography>
            </Box>
          </Grid>

          {/* Social */}
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: '#0A0A0A' }}>
              Follow Us
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography variant="body2" sx={{ color: 'rgba(0,0,0,0.3)' }}>
                X (Coming Soon)
              </Typography>
              <Typography variant="body2" sx={{ color: 'rgba(0,0,0,0.3)' }}>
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
            borderTop: '1px solid rgba(0,0,0,0.08)',
            textAlign: 'center',
            color: '#6B7280',
          }}
        >
          &copy; 2026 BrightPath. All rights reserved.
        </Typography>
      </Container>
    </Box>
  );
}
