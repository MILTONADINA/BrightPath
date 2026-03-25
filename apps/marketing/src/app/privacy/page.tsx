import { Container, Typography, Box } from '@mui/material';

export const metadata = { title: 'Privacy Policy — BrightPath' };

export default function PrivacyPage() {
  return (
    <Container maxWidth="md" sx={{ py: 8 }}>
      <Typography variant="h3" sx={{ fontWeight: 700, mb: 4 }}>Privacy Policy</Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Typography>BrightPath is committed to protecting the privacy of students, parents, staff, and school administrators. This policy describes how we collect, use, and protect your data.</Typography>
        <Typography variant="h5" sx={{ fontWeight: 600 }}>Data Collection</Typography>
        <Typography>We collect only the data necessary for educational management: student records, attendance, grades, fee information, and communication logs. All data is stored securely with encryption at rest and in transit.</Typography>
        <Typography variant="h5" sx={{ fontWeight: 600 }}>Data Protection</Typography>
        <Typography>We comply with the Kenya Data Protection Act 2019, South Africa POPIA, Nigeria NDPA, and the African Union Convention on Cyber Security and Personal Data Protection.</Typography>
        <Typography variant="h5" sx={{ fontWeight: 600 }}>Contact</Typography>
        <Typography>For privacy inquiries: privacy@brightpath.school</Typography>
      </Box>
    </Container>
  );
}
