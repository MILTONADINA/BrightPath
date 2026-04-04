import { Container, Typography, Box, Button } from '@mui/material';
import SchoolIcon from '@mui/icons-material/School';
import Link from 'next/link';

export default function NotFound() {
  return (
    <Container maxWidth="sm">
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '70vh',
          textAlign: 'center',
          py: 8,
        }}
      >
        <SchoolIcon sx={{ fontSize: 64, color: '#0A0A0A', mb: 3 }} />
        <Typography
          variant="h1"
          sx={{
            fontWeight: 800,
            fontSize: { xs: '2rem', md: '3rem' },
            letterSpacing: '-0.03em',
            color: '#0A0A0A',
            mb: 2,
          }}
        >
          Page Not Found
        </Typography>
        <Typography
          variant="body1"
          sx={{ color: '#6B7280', mb: 4, fontSize: { xs: '1rem', md: '1.15rem' } }}
        >
          The page you are looking for does not exist.
        </Typography>
        <Link href="/" style={{ textDecoration: 'none' }}>
          <Button
            variant="contained"
            size="large"
            sx={{
              bgcolor: '#0A0A0A',
              color: '#FFFFFF',
              textTransform: 'none',
              borderRadius: 2,
              fontWeight: 600,
              px: 4,
              py: 1.5,
              '&:hover': { bgcolor: '#222222' },
            }}
          >
            Back to Homepage
          </Button>
        </Link>
      </Box>
    </Container>
  );
}
