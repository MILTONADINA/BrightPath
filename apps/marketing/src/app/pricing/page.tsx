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
      <Box sx={{ bgcolor: 'primary.main', color: 'white', py: { xs: 6, md: 8 }, textAlign: 'center' }}>
        <Container maxWidth="md">
          <Typography variant="h3" sx={{ fontWeight: 700, mb: 2 }}>
            Simple, Transparent Pricing
          </Typography>
          <Typography variant="h6" sx={{ opacity: 0.9 }}>
            No hidden fees. No per-teacher charges. Pay per student, per year.
          </Typography>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: { xs: 4, md: 8 } }}>
        <Grid container spacing={4} justifyContent="center">
          {plans.map((plan) => (
            <Grid size={{ xs: 12, md: 4 }} key={plan.name}>
              <Card
                variant={plan.highlight ? 'elevation' : 'outlined'}
                sx={{
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  ...(plan.highlight && {
                    border: '2px solid',
                    borderColor: 'primary.main',
                    boxShadow: 6,
                    position: 'relative',
                  }),
                }}
              >
                {plan.highlight && (
                  <Chip label="Most Popular" color="primary" size="small" sx={{ position: 'absolute', top: -12, left: '50%', transform: 'translateX(-50%)' }} />
                )}
                <CardContent sx={{ flexGrow: 1, p: 4 }}>
                  <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>{plan.name}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>{plan.description}</Typography>
                  <Box sx={{ mb: 3 }}>
                    <Typography component="span" variant="h3" sx={{ fontWeight: 700 }}>{plan.price}</Typography>
                    {plan.period && <Typography component="span" variant="body1" color="text.secondary">{plan.period}</Typography>}
                  </Box>
                  <Button
                    variant={plan.highlight ? 'contained' : 'outlined'}
                    fullWidth
                    size="large"
                    href={PORTAL_URL}
                    sx={{ mb: 3 }}
                  >
                    {plan.price === 'Free' ? 'Get Started Free' : 'Start Free Trial'}
                  </Button>
                  <Divider sx={{ mb: 2 }} />
                  <List dense disablePadding>
                    {plan.features.map((f) => (
                      <ListItem key={f.text} disableGutters sx={{ py: 0.5 }}>
                        <ListItemIcon sx={{ minWidth: 32 }}>
                          {f.included ? <CheckIcon color="success" fontSize="small" /> : <CloseIcon color="disabled" fontSize="small" />}
                        </ListItemIcon>
                        <ListItemText primary={f.text} primaryTypographyProps={{ variant: 'body2', color: f.included ? 'text.primary' : 'text.disabled' }} />
                      </ListItem>
                    ))}
                  </List>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>

        <Box sx={{ mt: { xs: 6, md: 10 }, textAlign: 'center' }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            All prices in USD. Local currency billing available via M-Pesa, MTN MoMo, Airtel Money.
          </Typography>
          <Typography variant="body2" color="text.secondary">
            All plans include a 30-day free trial. No credit card required.
          </Typography>
        </Box>
      </Container>

      {/* Enterprise CTA */}
      <Box sx={{ bgcolor: 'primary.main', color: 'white', py: { xs: 5, md: 7 }, textAlign: 'center' }}>
        <Container maxWidth="sm">
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 2 }}>
            Need a Custom Plan?
          </Typography>
          <Typography variant="body1" sx={{ opacity: 0.9, mb: 3 }}>
            Running a large school network or university? We offer custom pricing, dedicated support, and on-site training for enterprise customers.
          </Typography>
          <Button
            variant="contained"
            size="large"
            href="/contact"
            sx={{ bgcolor: 'white', color: 'primary.main', '&:hover': { bgcolor: 'grey.100' } }}
          >
            Contact Us
          </Button>
        </Container>
      </Box>

      <Box sx={{ bgcolor: 'grey.50', py: { xs: 6, md: 10 } }}>
        <Container maxWidth="md">
          <Typography variant="h4" sx={{ fontWeight: 700, textAlign: 'center', mb: 6 }}>
            Frequently Asked Questions
          </Typography>
          {faqs.map((faq) => (
            <Box key={faq.q} sx={{ mb: 4 }}>
              <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>{faq.q}</Typography>
              <Typography variant="body1" color="text.secondary">{faq.a}</Typography>
            </Box>
          ))}
        </Container>
      </Box>

      {/* Platform Availability */}
      <Box sx={{ py: { xs: 5, md: 7 }, textAlign: 'center' }}>
        <Container maxWidth="sm">
          <DevicesIcon sx={{ fontSize: 40, color: 'primary.main', mb: 1.5 }} />
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 1.5 }}>
            Works on Every Platform
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
            BrightPath runs on web, Android, iOS, Windows, and macOS — so your team can work from any device, anywhere.
          </Typography>
          <Box sx={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 1.5, mt: 3 }}>
            {['Web', 'Android', 'iOS', 'Windows', 'macOS'].map((platform) => (
              <Chip key={platform} label={platform} variant="outlined" />
            ))}
          </Box>
        </Container>
      </Box>
    </Box>
  );
}
