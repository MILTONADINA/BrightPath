import type { Metadata } from 'next';
import { Box, Typography, Button, Container, Grid, Card, CardContent, Chip, Divider, List, ListItem, ListItemIcon, ListItemText } from '@mui/material';

export const metadata: Metadata = {
  title: 'Pricing — BrightPath',
  description: 'Simple, transparent pricing for African schools. Free starter plan, professional at $3/student/year, enterprise for school networks. M-Pesa, MTN MoMo accepted.',
};
const PORTAL_URL = process.env.NEXT_PUBLIC_PORTAL_URL || 'https://bright-path-ten.vercel.app';

import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import DevicesIcon from '@mui/icons-material/Devices';

const plans = [
  {
    name: 'Starter',
    price: 'Free',
    period: '',
    description: 'For small schools getting started',
    highlight: false,
    features: [
      { text: 'Up to 100 students', included: true },
      { text: '1 school', included: true },
      { text: 'Attendance tracking', included: true },
      { text: 'Grade management', included: true },
      { text: 'Basic reports', included: true },
      { text: 'Email support', included: true },
      { text: 'Offline sync', included: false },
      { text: 'Messaging', included: false },
      { text: 'Mobile money integration', included: false },
      { text: 'API access', included: false },
    ],
  },
  {
    name: 'Professional',
    price: '$3',
    period: '/student/year',
    description: 'For growing schools that need more',
    highlight: true,
    features: [
      { text: 'Up to 2,000 students', included: true },
      { text: '1 school', included: true },
      { text: 'Everything in Starter', included: true },
      { text: 'Offline sync (works without internet)', included: true },
      { text: 'Teacher-parent messaging', included: true },
      { text: 'Timetable management', included: true },
      { text: 'Advanced reports & exports', included: true },
      { text: 'Native mobile apps (Android & iOS)', included: true },
      { text: 'Priority email support', included: true },
      { text: 'Mobile money integration', included: false },
    ],
  },
  {
    name: 'Enterprise',
    price: '$5',
    period: '/student/year',
    description: 'For school networks and large institutions',
    highlight: false,
    features: [
      { text: 'Unlimited students', included: true },
      { text: 'Multi-school network management', included: true },
      { text: 'Everything in Professional', included: true },
      { text: 'M-Pesa, MTN MoMo, Airtel Money', included: true },
      { text: 'Stripe payment processing', included: true },
      { text: 'API access & webhooks', included: true },
      { text: 'Custom branding', included: true },
      { text: 'Dedicated account manager', included: true },
      { text: 'SLA guarantee (99.9% uptime)', included: true },
      { text: 'On-site training', included: true },
    ],
  },
];

const faqs = [
  { q: 'Can I pay in local currency?', a: 'Yes. We accept M-Pesa, MTN Mobile Money, Airtel Money, bank transfer, and Stripe. Prices are shown in USD but billed in your local currency at current exchange rates.' },
  { q: 'What happens when the internet goes down?', a: 'BrightPath works offline. Teachers can mark attendance, view grades, and check timetables without internet. Data syncs automatically when connectivity returns.' },
  { q: 'Do you support TVET and university institutions?', a: 'Yes. BrightPath serves pre-primary through university and TVET institutions across all 54 African countries.' },
  { q: 'How long does setup take?', a: 'Most schools are up and running within 1 day. Our onboarding wizard guides you through school setup, class creation, and staff invitations.' },
  { q: 'Can I migrate from another system?', a: 'Yes. We support CSV import for students, staff, and grades. Our team can help with complex migrations at no extra cost on Enterprise plans.' },
  { q: 'Is my data secure?', a: 'Absolutely. We use row-level security, encrypted storage, and tenant isolation. Your school data is completely separate from other schools on the platform.' },
];

export default function PricingPage() {
  return (
    <Box>
      {/* Hero — white */}
      <Box sx={{ bgcolor: '#FFFFFF', py: { xs: 8, md: 10 }, textAlign: 'center' }}>
        <Container maxWidth="md">
          <Typography variant="h1" sx={{ fontWeight: 800, mb: 2, letterSpacing: '-0.03em', color: '#0A0A0A', fontSize: { xs: '2.2rem', sm: '2.8rem', md: '3rem' } }}>
            Simple, Transparent Pricing
          </Typography>
          <Typography variant="body1" sx={{ color: '#6B7280', fontSize: { xs: '1rem', md: '1.15rem' } }}>
            No hidden fees. No per-teacher charges. Pay per student, per year.
          </Typography>
        </Container>
      </Box>

      {/* Pricing cards on white */}
      <Container maxWidth="lg" sx={{ py: { xs: 8, md: 10 } }}>
        <Grid container spacing={4} justifyContent="center">
          {plans.map((plan) => (
            <Grid size={{ xs: 12, md: 4 }} key={plan.name}>
              <Card
                variant="outlined"
                sx={{
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  borderRadius: 2,
                  border: '1px solid',
                  borderColor: plan.highlight ? '#0A0A0A' : 'rgba(0,0,0,0.1)',
                  ...(plan.highlight && {
                    borderWidth: 2,
                    position: 'relative',
                  }),
                }}
              >
                {plan.highlight && (
                  <Chip
                    label="Most Popular"
                    size="small"
                    sx={{
                      position: 'absolute',
                      top: -12,
                      left: '50%',
                      transform: 'translateX(-50%)',
                      bgcolor: '#0A0A0A',
                      color: '#FFFFFF',
                      fontWeight: 600,
                    }}
                  />
                )}
                <CardContent sx={{ flexGrow: 1, p: 3 }}>
                  <Typography variant="h2" component="h2" sx={{ fontWeight: 700, mb: 1, color: '#0A0A0A', fontSize: '1.35rem' }}>{plan.name}</Typography>
                  <Typography variant="body2" sx={{ mb: 3, color: '#6B7280' }}>{plan.description}</Typography>
                  <Box sx={{ mb: 3 }}>
                    <Typography component="span" variant="h3" sx={{ fontWeight: 800, color: '#0A0A0A' }}>{plan.price}</Typography>
                    {plan.period && <Typography component="span" variant="body1" sx={{ color: '#6B7280' }}>{plan.period}</Typography>}
                  </Box>
                  <Button
                    variant="contained"
                    fullWidth
                    size="large"
                    href={PORTAL_URL}
                    sx={{
                      mb: 3,
                      textTransform: 'none',
                      borderRadius: 2,
                      fontWeight: 600,
                      bgcolor: plan.highlight ? '#0A0A0A' : 'transparent',
                      color: plan.highlight ? '#FFFFFF' : '#0A0A0A',
                      border: plan.highlight ? 'none' : '1px solid #0A0A0A',
                      boxShadow: 'none',
                      '&:hover': {
                        bgcolor: plan.highlight ? '#222222' : 'rgba(10,10,10,0.04)',
                        boxShadow: 'none',
                      },
                    }}
                  >
                    {plan.price === 'Free' ? 'Get Started Free' : 'Start Free Trial'}
                  </Button>
                  <Divider sx={{ mb: 2 }} />
                  <List dense disablePadding>
                    {plan.features.map((f) => (
                      <ListItem key={f.text} disableGutters sx={{ py: 0.5 }}>
                        <ListItemIcon sx={{ minWidth: 32 }}>
                          {f.included
                            ? <CheckIcon aria-hidden="true" sx={{ color: '#0A0A0A', fontSize: 18 }} />
                            : <CloseIcon aria-hidden="true" sx={{ color: 'rgba(0,0,0,0.2)', fontSize: 18 }} />
                          }
                        </ListItemIcon>
                        <ListItemText
                          primary={f.text}
                          primaryTypographyProps={{
                            variant: 'body2',
                            sx: { color: f.included ? '#1A1A1A' : '#9CA3AF', textDecoration: f.included ? 'none' : 'line-through' },
                          }}
                        />
                      </ListItem>
                    ))}
                  </List>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>

        <Box sx={{ mt: { xs: 6, md: 8 }, textAlign: 'center' }}>
          <Typography variant="body2" sx={{ mb: 1, color: '#6B7280' }}>
            All prices in USD. Local currency billing available via M-Pesa, MTN MoMo, Airtel Money.
          </Typography>
          <Typography variant="body2" sx={{ color: '#6B7280' }}>
            All plans include a 30-day free trial. No credit card required.
          </Typography>
        </Box>
      </Container>

      {/* Enterprise CTA — white */}
      <Box sx={{ bgcolor: '#FFFFFF', py: { xs: 8, md: 10 }, textAlign: 'center', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
        <Container maxWidth="sm">
          <Typography variant="h2" sx={{ fontWeight: 700, mb: 2, color: '#0A0A0A', fontSize: { xs: '1.5rem', md: '2rem' } }}>
            Need a Custom Plan?
          </Typography>
          <Typography variant="body1" sx={{ color: '#6B7280', mb: 4 }}>
            Running a large school network or university? We offer custom pricing, dedicated support, and on-site training for enterprise customers.
          </Typography>
          <Button
            variant="contained"
            size="large"
            href="/contact"
            sx={{
              bgcolor: '#0A0A0A',
              color: '#FFFFFF',
              textTransform: 'none',
              borderRadius: 2,
              fontWeight: 600,
              px: 4,
              '&:hover': { bgcolor: '#222222' },
            }}
          >
            Contact Us
          </Button>
        </Container>
      </Box>

      {/* FAQ — light bg */}
      <Box sx={{ bgcolor: '#F8F9FA', py: { xs: 8, md: 10 } }}>
        <Container maxWidth="md">
          <Typography variant="h2" sx={{ fontWeight: 700, textAlign: 'center', mb: 6, color: '#0A0A0A', fontSize: { xs: '1.75rem', md: '2.25rem' } }}>
            Frequently Asked Questions
          </Typography>
          {faqs.map((faq) => (
            <Box key={faq.q} sx={{ mb: 4 }}>
              <Typography variant="h3" sx={{ fontWeight: 600, mb: 1, color: '#0A0A0A', fontSize: '1.1rem' }}>{faq.q}</Typography>
              <Typography variant="body1" sx={{ color: '#6B7280' }}>{faq.a}</Typography>
            </Box>
          ))}
        </Container>
      </Box>

      {/* Platform Availability — white */}
      <Box sx={{ py: { xs: 8, md: 10 }, textAlign: 'center', bgcolor: '#FFFFFF' }}>
        <Container maxWidth="sm">
          <DevicesIcon aria-hidden="true" sx={{ fontSize: 40, color: '#0A0A0A', mb: 1.5 }} />
          <Typography variant="h2" sx={{ fontWeight: 700, mb: 1.5, color: '#0A0A0A', fontSize: { xs: '1.5rem', md: '1.75rem' } }}>
            Works on Every Platform
          </Typography>
          <Typography variant="body1" sx={{ mb: 2, color: '#6B7280' }}>
            BrightPath runs on web, Android, iOS, Windows, and macOS — so your team can work from any device, anywhere.
          </Typography>
          <Box sx={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 1.5, mt: 3 }}>
            {['Web', 'Android', 'iOS', 'Windows', 'macOS'].map((platform) => (
              <Chip
                key={platform}
                label={platform}
                variant="outlined"
                sx={{ borderColor: 'rgba(0,0,0,0.15)', color: '#1A1A1A' }}
              />
            ))}
          </Box>
        </Container>
      </Box>
    </Box>
  );
}
