'use client';

import { Container, Typography, Box, Button } from '@mui/material';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';

export default function Error({
  error: _error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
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
        <ErrorOutlineIcon sx={{ fontSize: 64, color: '#0A0A0A', mb: 3 }} />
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
          Something Went Wrong
        </Typography>
        <Typography
          variant="body1"
          sx={{ color: '#6B7280', mb: 4, fontSize: { xs: '1rem', md: '1.15rem' } }}
        >
          An unexpected error occurred. Please try again.
        </Typography>
        <Button
          onClick={reset}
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
          Try Again
        </Button>
      </Box>
    </Container>
  );
}
