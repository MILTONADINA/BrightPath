import { Box, Typography, Button, Container, Grid, Card, CardContent, Avatar } from '@mui/material';
import SmartphoneIcon from '@mui/icons-material/Smartphone';
import QrCode2Icon from '@mui/icons-material/QrCode2';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import AssessmentIcon from '@mui/icons-material/Assessment';
import PaymentsIcon from '@mui/icons-material/Payments';
import ForumIcon from '@mui/icons-material/Forum';
import AccountTreeIcon from '@mui/icons-material/AccountTree';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import FormatQuoteIcon from '@mui/icons-material/FormatQuote';

const PORTAL_URL = process.env.NEXT_PUBLIC_PORTAL_URL || 'https://bright-path-ten.vercel.app';

const features = [
  { title: 'Attendance', desc: 'Mark attendance in seconds. Works offline on any Android phone.', icon: EventAvailableIcon },
  { title: 'Grades & Reports', desc: 'Grade entry, report cards, transcripts — automated for every term.', icon: AssessmentIcon },
  { title: 'Fee Collection', desc: 'M-Pesa, Airtel Money, MTN MoMo, bank transfer, and card payments.', icon: PaymentsIcon },
  { title: 'Communication', desc: 'SMS, WhatsApp, in-app messaging to parents and staff.', icon: ForumIcon },
  { title: 'Multi-School Networks', desc: 'Manage 1 school or 100. Group analytics, shared billing, central admin.', icon: AccountTreeIcon },
  { title: 'Offline-First', desc: 'Designed for unreliable connectivity. Sync when connected.', icon: CloudOffIcon },
];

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

const stats = [
  { value: '50+', label: 'Schools' },
  { value: '10,000+', label: 'Students' },
  { value: '54', label: 'Countries Supported' },
  { value: '99.9%', label: 'Uptime' },
];

export default function HomePage() {
  return (
    <Box>
      {/* Hero — white background, black text, accent blue highlight */}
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
            <Box component="span" sx={{ color: '#0A0A0A', borderBottom: '3px solid #0A0A0A' }}>
              Africa&apos;s scholars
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
            One platform for attendance, grades, fees, and messaging.
            From pre-primary through university — built for African schools.
          </Typography>
          <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button
              variant="contained"
              size="large"
              href={PORTAL_URL}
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
              Get Started Free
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

      {/* Features — light grey background */}
      <Box sx={{ bgcolor: '#F8F9FA', py: { xs: 8, md: 10 } }}>
        <Container maxWidth="lg">
          <Typography
            variant="h2"
            sx={{ fontWeight: 700, textAlign: 'center', mb: 1.5, color: '#0A0A0A', fontSize: { xs: '1.75rem', md: '2.25rem' } }}
          >
            Everything Your School Needs
          </Typography>
          <Typography
            variant="body1"
            sx={{ textAlign: 'center', mb: 6, color: '#6B7280', maxWidth: 500, mx: 'auto' }}
          >
            Powerful tools designed for the realities of African education.
          </Typography>
          <Grid container spacing={3}>
            {features.map((feature) => {
              const IconComponent = feature.icon;
              return (
                <Grid size={{ xs: 12, sm: 6, md: 4 }} key={feature.title}>
                  <Box
                    sx={{
                      p: 3,
                      border: '1px solid',
                      borderColor: 'rgba(0,0,0,0.08)',
                      borderRadius: 2,
                      height: '100%',
                      bgcolor: '#FFFFFF',
                      transition: 'border-color 0.2s',
                      '&:hover': { borderColor: 'rgba(0,0,0,0.2)' },
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
                      <IconComponent aria-hidden="true" sx={{ color: '#0A0A0A', fontSize: 28 }} />
                      <Typography variant="h3" sx={{ fontWeight: 600, color: '#0A0A0A', fontSize: '1.1rem' }}>{feature.title}</Typography>
                    </Box>
                    <Typography variant="body2" sx={{ color: '#6B7280' }}>{feature.desc}</Typography>
                  </Box>
                </Grid>
              );
            })}
          </Grid>
        </Container>
      </Box>

      {/* Stats — white background */}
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

      {/* Testimonials — light grey background */}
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

      {/* Download the App — white background */}
      <Box sx={{ bgcolor: '#FFFFFF', py: { xs: 8, md: 10 }, textAlign: 'center', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
        <Container maxWidth="md">
          <SmartphoneIcon aria-hidden="true" sx={{ fontSize: 48, color: '#0A0A0A', mb: 2 }} />
          <Typography variant="h2" sx={{ fontWeight: 700, mb: 2, color: '#0A0A0A', fontSize: { xs: '1.75rem', md: '2.25rem' } }}>
            Download the App
          </Typography>
          <Typography variant="body1" sx={{ mb: 4, maxWidth: 520, mx: 'auto', color: '#6B7280' }}>
            Get BrightPath on your phone for attendance, grades, and payments on the go.
          </Typography>
          <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap', mb: 4 }}>
            <Button
              variant="contained"
              size="large"
              href="https://play.google.com/store/apps/details?id=school.brightpath.brightpath"
              sx={{
                bgcolor: '#0A0A0A',
                color: '#FFFFFF',
                px: 3,
                py: 1.5,
                borderRadius: 2,
                textTransform: 'none',
                fontSize: '1rem',
                fontWeight: 600,
                '&:hover': { bgcolor: '#222222' },
              }}
            >
              Available on Google Play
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
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, color: '#6B7280' }}>
            <QrCode2Icon aria-hidden="true" sx={{ fontSize: 20 }} />
            <Typography variant="body2">
              Scan the QR code on our Play Store listing to download instantly
            </Typography>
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
            Join thousands of African schools using BrightPath.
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
