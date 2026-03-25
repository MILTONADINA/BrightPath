import { Container, Typography, Box, TextField, Button } from '@mui/material';

export const metadata = { title: 'Contact Us — BrightPath' };

export default function ContactPage() {
  return (
    <Container maxWidth="sm" sx={{ py: 8 }}>
      <Typography variant="h3" sx={{ fontWeight: 700, mb: 2 }}>Contact Us</Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
        Have questions about BrightPath? We would love to hear from you.
      </Typography>
      <Box component="form" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TextField label="Name" required fullWidth />
        <TextField label="Email" type="email" required fullWidth />
        <TextField label="School Name" fullWidth />
        <TextField label="Message" multiline rows={4} required fullWidth />
        <Button variant="contained" size="large" type="submit">Send Message</Button>
      </Box>
      <Box sx={{ mt: 4, pt: 4, borderTop: 1, borderColor: 'divider' }}>
        <Typography variant="body2" color="text.secondary">
          Email: support@brightpath.school | Phone: +254 700 000 000
        </Typography>
      </Box>
    </Container>
  );
}
