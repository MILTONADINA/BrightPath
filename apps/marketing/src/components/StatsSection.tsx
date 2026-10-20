import { Box, Typography, Container } from '@mui/material';

const capabilities = [
  { title: 'Tenant scoped by design', detail: 'Built to keep each institution’s data separate' },
  { title: 'Role based', detail: 'Permission-aware workflows' },
  { title: 'API backed', detail: 'One shared data contract' },
  { title: 'Browser access', detail: 'Desktop web portal' },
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
          {capabilities.map((capability) => (
            <Box key={capability.title} sx={{ textAlign: 'center', minWidth: 140 }}>
              <Typography
                variant="h3"
                component="span"
                sx={{ fontWeight: 800, mb: 0.5, display: 'block', color: '#0A0A0A', letterSpacing: '-0.02em' }}
              >
                {capability.title}
              </Typography>
              <Typography variant="body1" sx={{ color: '#6B7280' }}>
                {capability.detail}
              </Typography>
            </Box>
          ))}
        </Box>
      </Container>
    </Box>
  );
}
