import { Container, Typography, Box } from '@mui/material';

export const metadata = { title: 'Terms of Service — BrightPath' };

export default function TermsPage() {
  return (
    <Container maxWidth="md" sx={{ py: 8 }}>
      <Typography variant="h3" sx={{ fontWeight: 700, mb: 4 }}>Terms of Service</Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Typography>By using BrightPath, you agree to these terms. BrightPath provides a multi-tenant school management platform for educational institutions.</Typography>
        <Typography variant="h5" sx={{ fontWeight: 600 }}>Service Description</Typography>
        <Typography>BrightPath provides student management, attendance tracking, grade management, fee collection, communication tools, and analytics for educational institutions across Africa.</Typography>
        <Typography variant="h5" sx={{ fontWeight: 600 }}>Data Ownership</Typography>
        <Typography>Schools retain full ownership of their data. BrightPath processes data only as directed by the school administrator. Data can be exported at any time.</Typography>
        <Typography variant="h5" sx={{ fontWeight: 600 }}>Contact</Typography>
        <Typography>For questions: legal@brightpath.school</Typography>
      </Box>
    </Container>
  );
}
