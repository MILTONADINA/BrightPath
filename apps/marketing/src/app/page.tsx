import { Box, Typography, Button, Container } from '@mui/material';
import SmartphoneIcon from '@mui/icons-material/Smartphone';
import { PORTAL_URL } from '@/lib/constants';
import HeroSection from '@/components/HeroSection';
import FeaturesHighlight from '@/components/FeaturesHighlight';
import StatsSection from '@/components/StatsSection';
import ProductPrinciplesSection from '@/components/ProductPrinciplesSection';

export default function HomePage() {
  return (
    <Box>
      <HeroSection />
      <FeaturesHighlight />
      <StatsSection />
      <ProductPrinciplesSection />

      {/* Mobile app release status — white background */}
      <Box sx={{ bgcolor: '#FFFFFF', py: { xs: 8, md: 10 }, textAlign: 'center', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
        <Container maxWidth="md">
          <SmartphoneIcon aria-hidden="true" sx={{ fontSize: 48, color: '#0A0A0A', mb: 2 }} />
          <Typography variant="h2" sx={{ fontWeight: 700, mb: 2, color: '#0A0A0A', fontSize: { xs: '1.75rem', md: '2.25rem' } }}>
            BrightPath Mobile Apps
          </Typography>
          <Typography variant="body1" sx={{ mb: 4, maxWidth: 520, mx: 'auto', color: '#6B7280' }}>
            Native Android and iOS releases are coming soon. Store download
            links will be published here when they are available.
          </Typography>
          <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap', mb: 4 }}>
            <Button
              variant="contained"
              size="large"
              disabled
              sx={{
                bgcolor: '#0A0A0A',
                color: 'rgba(0,0,0,0.35)',
                px: 3,
                py: 1.5,
                borderRadius: 2,
                textTransform: 'none',
                fontSize: '1rem',
                fontWeight: 600,
              }}
            >
              Google Play (Coming Soon)
            </Button>
            <Button
              variant="outlined"
              size="large"
              disabled
              sx={{
                px: 3,
                py: 1.5,
                borderRadius: 2,
                textTransform: 'none',
                fontSize: '1rem',
                borderColor: 'rgba(0,0,0,0.2)',
                color: 'rgba(0,0,0,0.35)',
              }}
            >
              Coming Soon on App Store
            </Button>
          </Box>
        </Container>
      </Box>

      {/* Final CTA — white background */}
      <Box sx={{ bgcolor: '#FFFFFF', py: { xs: 8, md: 10 }, textAlign: 'center' }}>
        <Container maxWidth="sm">
          <Typography variant="h2" sx={{ fontWeight: 700, mb: 2, color: '#0A0A0A', fontSize: { xs: '1.5rem', md: '2rem' } }}>
            Ready to get started?
          </Typography>
          <Typography variant="body1" sx={{ mb: 4, color: '#6B7280' }}>
            Explore BrightPath in your browser and see whether it fits your
            institution&apos;s workflows.
          </Typography>
          <Button
            variant="contained"
            size="large"
            href={PORTAL_URL}
            sx={{
              px: 4,
              py: 1.2,
              fontWeight: 600,
              textTransform: 'none',
              borderRadius: 2,
              bgcolor: '#0A0A0A',
              color: '#FFFFFF',
              '&:hover': { bgcolor: '#222222' },
            }}
          >
            Start Your Free Trial
          </Button>
        </Container>
      </Box>

      {/* Footer is in layout.tsx */}
    </Box>
  );
}
