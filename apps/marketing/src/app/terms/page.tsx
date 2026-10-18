import { Container, Typography } from '@mui/material';

// LB-08: the previous legal text was removed because it asserted providers,
// jurisdictions and terms no approved release profile enables. Do not restore
// or write replacement text without qualified counsel:
// docs/product/owner-decisions/LB-08-LEGAL-PRIVACY.md.

export const metadata = {
  // Placeholder until counsel writes the text (LB-08): keep it out of search results.
  robots: { index: false, follow: false },
  title: 'Terms of Service — BrightPath',
  description: 'The BrightPath terms of service is being prepared and is not yet published.',
};

export default function TermsPage() {
  return (
    <Container maxWidth="md" sx={{ py: { xs: 6, md: 10 } }}>
      <Typography variant="h1" component="h1" sx={{ fontWeight: 800, fontSize: { xs: '2rem', md: '2.5rem' }, mb: 2 }}>
        Terms of Service
      </Typography>
      <Typography variant="body1" color="text.secondary">
        The BrightPath terms of service is awaiting review by qualified legal counsel and is not yet published. Please contact us through the contact page with any question in the meantime.
      </Typography>
    </Container>
  );
}
