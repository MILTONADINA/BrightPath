import { Box, Typography, Container } from '@mui/material';

const stats = [
  { value: '50+', label: 'Schools' },
  { value: '10,000+', label: 'Students' },
  { value: '54', label: 'Countries Supported' },
  { value: '99.9%', label: 'Uptime' },
];

export default function StatsSection() {
  return (
    <Box sx={{ bgcolor: '#FFFFFF', py: { xs: 8, md: 10 }, borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
      <Container maxWidth="lg">
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: { xs: 4, md: 8 },
          }}
        >
          {stats.map((stat) => (
            <Box key={stat.label} sx={{ textAlign: 'center', minWidth: 140 }}>
              <Typography
                variant="h3"
                component="span"
                sx={{ fontWeight: 800, mb: 0.5, display: 'block', color: '#0A0A0A', letterSpacing: '-0.02em' }}
              >
                {stat.value}
              </Typography>
              <Typography variant="body1" sx={{ color: '#6B7280' }}>
                {stat.label}
              </Typography>
            </Box>
          ))}
        </Box>
      </Container>
    </Box>
  );
}
