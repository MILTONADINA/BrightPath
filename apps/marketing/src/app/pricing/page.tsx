import type { Metadata } from 'next';
import renderPricingOffer from '../../components/pricing/PricingOffer';
import { Box, Typography, Button, Container, Grid, Card, CardContent, Chip, List, ListItem, ListItemIcon, ListItemText } from '@mui/material';

export const metadata: Metadata = {
  title: 'Pricing — BrightPath',
  description: 'BrightPath is preparing for early access. Pricing is agreed directly with each participating school; public plans will be published once they are approved.',
};
import CheckIcon from '@mui/icons-material/Check';
import ScheduleIcon from '@mui/icons-material/Schedule';
import DevicesIcon from '@mui/icons-material/Devices';

// Public claims follow the draft release profile
// (docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md) under INV-TRUTH-028.
// Prices, plans and trials wait on docs/product/owner-decisions/OWNER-COMMERCIAL-001.md.
const firstRelease = [
  'Attendance registers taken in the web portal',
  'Assessments, grade entry and approval before publication',
  'Fee items, invoices and manual records of cash or bank payments',
  'School setup: years, terms, classes, subjects and staff assignments',
  'Staff accounts with role-based access',
  'School reports that state exactly what they include',
];

const planned = [
  'Native Android and iOS apps',
  'Offline daily workflows',
  'Online payments, including mobile money',
  'Parent and student access',
  'Multi-school networks',
];

const faqs = [
  { q: 'How much does BrightPath cost?', a: 'During early access, pricing and billing terms, including currency, are agreed directly with each participating school. We will publish plans once they are approved.' },
  { q: 'Can parents pay fees online?', a: 'Not yet. In the first release, school finance staff record cash and bank payments manually. Online and mobile-money payments are planned and not yet available.' },
  { q: 'What happens when the internet goes down?', a: 'The first release needs an internet connection and has no offline mode. Anything not yet saved to BrightPath, such as a form you are still filling in, can be lost if the connection or device is lost. Offline daily workflows are planned for the native apps.' },
  { q: 'Do you support TVET and university institutions?', a: 'Not yet. The first release is for a single school. Support for other institution types, including TVET and universities, is planned.' },
  { q: 'How does setup work?', a: 'During early access the BrightPath team sets up your school with you; your administrator then invites staff.' },
  { q: 'Can I bring records from another system?', a: 'Moving records from another system is not yet available, and how existing records would be brought in has not been decided.' },
  { q: 'How is school data protected?', a: 'BrightPath is designed so that the server checks each request against the user’s school and role.' },
];

export default function PricingPage() {
  const offer = renderPricingOffer();
  if (offer) return offer;

  return (
    <Box>
      {/* Hero — white */}
      <Box sx={{ bgcolor: '#FFFFFF', py: { xs: 8, md: 10 }, textAlign: 'center' }}>
        <Container maxWidth="md">
          <Typography variant="h1" sx={{ fontWeight: 800, mb: 2, letterSpacing: '-0.03em', color: '#0A0A0A', fontSize: { xs: '2.2rem', sm: '2.8rem', md: '3rem' } }}>
            Pricing
          </Typography>
          <Typography variant="body1" sx={{ color: '#6B7280', fontSize: { xs: '1rem', md: '1.15rem' } }}>
            BrightPath is preparing for early access. Pricing is agreed directly
            with each participating school; public plans will be published once
            they are approved.
          </Typography>
        </Container>
      </Box>

      {/* Early access on white */}
      <Container maxWidth="lg" sx={{ py: { xs: 8, md: 10 } }}>
        <Grid container spacing={4} justifyContent="center">
          <Grid size={{ xs: 12, md: 6 }}>
            <Card
              variant="outlined"
              sx={{ height: '100%', borderRadius: 2, border: '2px solid #0A0A0A' }}
            >
              <CardContent sx={{ p: 3 }}>
                <Typography variant="h2" component="h2" sx={{ fontWeight: 700, mb: 1, color: '#0A0A0A', fontSize: '1.35rem' }}>
                  Early access
                </Typography>
                <Typography variant="body2" sx={{ mb: 3, color: '#6B7280' }}>
                  What the first release is designed to include, in the web portal:
                </Typography>
                <List dense disablePadding>
                  {firstRelease.map((text) => (
                    <ListItem key={text} disableGutters sx={{ py: 0.5 }}>
                      <ListItemIcon sx={{ minWidth: 32 }}>
                        <CheckIcon aria-hidden="true" sx={{ color: '#0A0A0A', fontSize: 18 }} />
                      </ListItemIcon>
                      <ListItemText primary={text} primaryTypographyProps={{ variant: 'body2', sx: { color: '#1A1A1A' } }} />
                    </ListItem>
                  ))}
                </List>
                <Button
                  variant="contained"
                  fullWidth
                  size="large"
                  href="/contact"
                  sx={{
                    mt: 3,
                    textTransform: 'none',
                    borderRadius: 2,
                    fontWeight: 600,
                    bgcolor: '#0A0A0A',
                    color: '#FFFFFF',
                    boxShadow: 'none',
                    '&:hover': { bgcolor: '#222222', boxShadow: 'none' },
                  }}
                >
                  Ask about early access
                </Button>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Card
              variant="outlined"
              sx={{ height: '100%', borderRadius: 2, border: '1px solid rgba(0,0,0,0.1)' }}
            >
              <CardContent sx={{ p: 3 }}>
                <Typography variant="h2" component="h2" sx={{ fontWeight: 700, mb: 1, color: '#0A0A0A', fontSize: '1.35rem' }}>
                  Planned — not yet available
                </Typography>
                <Typography variant="body2" sx={{ mb: 3, color: '#6B7280' }}>
                  These are on the roadmap. None is part of the first release.
                </Typography>
                <List dense disablePadding>
                  {planned.map((text) => (
                    <ListItem key={text} disableGutters sx={{ py: 0.5 }}>
                      <ListItemIcon sx={{ minWidth: 32 }}>
                        <ScheduleIcon aria-hidden="true" sx={{ color: '#9CA3AF', fontSize: 18 }} />
                      </ListItemIcon>
                      <ListItemText primary={text} primaryTypographyProps={{ variant: 'body2', sx: { color: '#6B7280' } }} />
                    </ListItem>
                  ))}
                </List>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Container>

      {/* Early-access CTA — white */}
      <Box sx={{ bgcolor: '#FFFFFF', py: { xs: 8, md: 10 }, textAlign: 'center', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
        <Container maxWidth="sm">
          <Typography variant="h2" sx={{ fontWeight: 700, mb: 2, color: '#0A0A0A', fontSize: { xs: '1.5rem', md: '2rem' } }}>
            Interested in Early Access?
          </Typography>
          <Typography variant="body1" sx={{ color: '#6B7280', mb: 4 }}>
            Tell us about your school and what you need. We will reply by email.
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
            Desktop Web Access
          </Typography>
          <Typography variant="body1" sx={{ mb: 2, color: '#6B7280' }}>
            Use the BrightPath portal in a supported web browser. An internet
            connection is required. Native Android and iOS apps are planned and
            not yet available.
          </Typography>
          <Box sx={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 1.5, mt: 3 }}>
            {['Desktop web browsers', 'Android app — planned', 'iOS app — planned'].map((platform) => (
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
