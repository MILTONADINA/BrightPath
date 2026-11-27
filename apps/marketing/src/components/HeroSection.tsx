import { Box, Typography, Button, Container } from '@mui/material';

export default function HeroSection() {
  return (
    <Box sx={{ pt: { xs: 10, md: 14 }, pb: { xs: 8, md: 10 }, textAlign: 'center', bgcolor: '#FFFFFF' }}>
      <Container maxWidth="md">
        <Typography
          variant="h1"
          sx={{
            fontWeight: 800,
            fontSize: { xs: '2.2rem', sm: '2.8rem', md: '3.5rem' },
            lineHeight: 1.1,
            mb: 2.5,
            color: '#0A0A0A',
            letterSpacing: '-0.03em',
          }}
        >
          Lighting the path for{' '}
          <Box component="span" sx={{ color: '#0A0A0A' }}>
            school management
          </Box>
        </Typography>
        <Typography
          variant="body1"
          sx={{
            fontSize: { xs: '1rem', md: '1.15rem' },
            color: '#6B7280',
            maxWidth: 520,
            mx: 'auto',
            mb: 4.5,
          }}
        >
          Attendance, grades and school fees in one web portal. BrightPath aims
          to grow across Africa; the first release is for a single school and
          BrightPath is preparing for early access.
        </Typography>
        <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Button
            variant="contained"
            size="large"
            href="/contact"
            sx={{
              px: 4,
              py: 1.2,
              fontWeight: 600,
              fontSize: '0.95rem',
              textTransform: 'none',
              borderRadius: 2,
              bgcolor: '#0A0A0A',
              color: '#FFFFFF',
              '&:hover': { bgcolor: '#222222' },
            }}
          >
            Ask about early access
          </Button>
          <Button
            variant="outlined"
            size="large"
            href="/pricing"
            sx={{
              px: 4,
              py: 1.2,
              fontWeight: 600,
              fontSize: '0.95rem',
              textTransform: 'none',
              borderRadius: 2,
              borderColor: '#0A0A0A',
              color: '#0A0A0A',
              '&:hover': { bgcolor: 'rgba(10,10,10,0.04)', borderColor: '#0A0A0A' },
            }}
          >
            See Pricing
          </Button>
        </Box>
      </Container>
    </Box>
  );
}
