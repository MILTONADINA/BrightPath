import { Container, Typography } from '@mui/material';

// LB-08: the previous legal text was removed because it asserted providers,
// jurisdictions and terms no approved release profile enables. Do not restore
// or write replacement text without qualified counsel:
// docs/product/owner-decisions/LB-08-LEGAL-PRIVACY.md.

export const metadata = {
  // Placeholder until counsel writes the text (LB-08): keep it out of search results.
  robots: { index: false, follow: false },
  title: 'Terms of Service — BrightPath',
  description: 'This page is being updated.',
};

export default function TermsPage() {
  return (
    <Container maxWidth="md" sx={{ py: { xs: 6, md: 10 } }}>
      <Typography variant="h1" component="h1" sx={{ fontWeight: 800, fontSize: { xs: '2rem', md: '2.5rem' }, mb: 2 }}>
        Terms of Service
      </Typography>
      <Typography variant="body1" color="text.secondary">
        This page is being updated; contact us at the address listed on the contact page.
      </Typography>
    </Container>
  );
}
