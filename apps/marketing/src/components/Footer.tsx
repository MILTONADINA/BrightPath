import Link from 'next/link';
import { Box, Container, Typography, Grid } from '@mui/material';

export default function Footer() {
  return (
    <Box
      component="footer"
      sx={{ borderTop: 1, borderColor: 'divider', bgcolor: 'grey.50', py: { xs: 4, md: 6 } }}
    >
      <Container maxWidth="lg">
        <Grid container spacing={4}>
          {/* Product */}
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
              Product
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Link href="/" style={{ textDecoration: 'none' }}>
                <Typography variant="body2" sx={{ color: 'text.secondary', '&:hover': { color: 'primary.main' } }}>
                  Home
                </Typography>
              </Link>
              <Link href="/features" style={{ textDecoration: 'none' }}>
                <Typography variant="body2" sx={{ color: 'text.secondary', '&:hover': { color: 'primary.main' } }}>
                  Features
                </Typography>
              </Link>
              <Link href="/pricing" style={{ textDecoration: 'none' }}>
                <Typography variant="body2" sx={{ color: 'text.secondary', '&:hover': { color: 'primary.main' } }}>
                  Pricing
                </Typography>
              </Link>
            </Box>
          </Grid>

          {/* Legal */}
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
              Legal
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Link href="/privacy" style={{ textDecoration: 'none' }}>
                <Typography variant="body2" sx={{ color: 'text.secondary', '&:hover': { color: 'primary.main' } }}>
                  Privacy Policy
                </Typography>
              </Link>
              <Link href="/terms" style={{ textDecoration: 'none' }}>
                <Typography variant="body2" sx={{ color: 'text.secondary', '&:hover': { color: 'primary.main' } }}>
                  Terms of Service
                </Typography>
              </Link>
            </Box>
          </Grid>

          {/* Contact */}
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
              Contact
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography
                component="a"
                href="mailto:support@brightpath.school"
                variant="body2"
                sx={{ color: 'text.secondary', textDecoration: 'none', '&:hover': { color: 'primary.main' } }}
              >
                support@brightpath.school
              </Typography>
              <Link href="/contact" style={{ textDecoration: 'none' }}>
                <Typography variant="body2" sx={{ color: 'text.secondary', '&:hover': { color: 'primary.main' } }}>
                  Contact Form
                </Typography>
              </Link>
            </Box>
          </Grid>

          {/* Mobile App */}
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
              Mobile App
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {/* TODO: Replace with actual Play Store listing URL once published */}
              <Typography
                component="a"
                href="#"
                variant="body2"
                sx={{ color: 'text.secondary', textDecoration: 'none', '&:hover': { color: 'primary.main' } }}
              >
                Google Play
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.disabled' }}>
                App Store (Coming Soon)
              </Typography>
            </Box>
          </Grid>

          {/* Social */}
          <Grid size={{ xs: 6, md: 2.4 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
              Follow Us
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography
                component="a"
                href="https://x.com/brightpath"
                target="_blank"
                rel="noopener noreferrer"
                variant="body2"
                sx={{ color: 'text.secondary', textDecoration: 'none', '&:hover': { color: 'primary.main' } }}
              >
                X (Twitter)
              </Typography>
              <Typography
                component="a"
                href="https://linkedin.com/company/brightpath"
                target="_blank"
                rel="noopener noreferrer"
                variant="body2"
                sx={{ color: 'text.secondary', textDecoration: 'none', '&:hover': { color: 'primary.main' } }}
              >
                LinkedIn
              </Typography>
            </Box>
          </Grid>
        </Grid>

        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ mt: 4, pt: 3, borderTop: 1, borderColor: 'divider', textAlign: 'center' }}
        >
          &copy; 2026 BrightPath. All rights reserved.
        </Typography>
      </Container>
    </Box>
  );
}
