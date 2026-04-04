import { Box, Typography, Container, Grid, Card, CardContent, Avatar } from '@mui/material';
import FormatQuoteIcon from '@mui/icons-material/FormatQuote';

const testimonials = [
  {
    name: 'Grace Muthoni',
    role: 'Headteacher',
    school: 'Sunrise Academy, Nairobi, Kenya',
    avatar: 'GM',
    quote: 'BrightPath has saved us over 10 hours a week on administration. Attendance, report cards, fee tracking — everything that used to take days now happens in minutes. Our teachers can finally focus on teaching.',
  },
  {
    name: 'Adebayo Ogunlade',
    role: 'Senior Teacher',
    school: 'Victory International School, Lagos, Nigeria',
    avatar: 'AO',
    quote: 'During the rainy season our internet drops for days at a time. With BrightPath, I mark attendance and enter grades offline — it all syncs when we reconnect. No more lost records.',
  },
  {
    name: 'Ama Owusu-Mensah',
    role: 'School Network Director',
    school: 'Lighthouse Education Group, Accra, Ghana',
    avatar: 'AO',
    quote: 'Managing 12 schools used to mean 12 different spreadsheets and constant phone calls. Now I see real-time dashboards for every campus from one screen. BrightPath changed how we operate.',
  },
];

export default function TestimonialsSection() {
  return (
    <Box sx={{ bgcolor: '#F8F9FA', py: { xs: 8, md: 10 } }}>
      <Container maxWidth="lg">
        <Typography
          variant="h2"
          sx={{ fontWeight: 700, textAlign: 'center', mb: 2, color: '#0A0A0A', fontSize: { xs: '1.75rem', md: '2.25rem' } }}
        >
          What Educators Are Saying
        </Typography>
        <Typography
          variant="body1"
          sx={{ textAlign: 'center', mb: 6, maxWidth: 600, mx: 'auto', color: '#6B7280' }}
        >
          Hear from school leaders across the continent who are transforming their operations with BrightPath.
        </Typography>
        <Grid container spacing={3}>
          {testimonials.map((t) => (
            <Grid size={{ xs: 12, md: 4 }} key={t.name}>
              <Card
                sx={{
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  borderRadius: 2,
                  bgcolor: '#FFFFFF',
                  border: '1px solid rgba(0,0,0,0.08)',
                  boxShadow: 'none',
                  transition: 'border-color 0.2s',
                  '&:hover': { borderColor: 'rgba(0,0,0,0.2)' },
                }}
              >
                <CardContent sx={{ flexGrow: 1, p: 3 }}>
                  <FormatQuoteIcon aria-hidden="true" sx={{ color: '#0A0A0A', fontSize: 32, mb: 1, transform: 'scaleX(-1)' }} />
                  <Typography
                    variant="body2"
                    sx={{ mb: 3, fontStyle: 'italic', color: '#6B7280' }}
                  >
                    &ldquo;{t.quote}&rdquo;
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Avatar
                      sx={{
                        bgcolor: '#0A0A0A',
                        width: 44,
                        height: 44,
                        fontSize: '0.95rem',
                        fontWeight: 600,
                        color: '#FFFFFF',
                      }}
                    >
                      {t.avatar}
                    </Avatar>
                    <Box>
                      <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#0A0A0A' }}>
                        {t.name}
                      </Typography>
                      <Typography variant="caption" sx={{ color: '#6B7280' }}>
                        {t.role}, {t.school}
                      </Typography>
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Container>
    </Box>
  );
}
