'use client';

import { useState, FormEvent } from 'react';
import { Container, Typography, Box, TextField, Button, Alert } from '@mui/material';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://brightpath-1-8lx7.onrender.com';

export default function ContactPage() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatus('loading');

    const form = new FormData(e.currentTarget);
    const body = {
      name: form.get('name') as string,
      email: form.get('email') as string,
      schoolName: form.get('schoolName') as string,
      message: form.get('message') as string,
    };

    try {
      const res = await fetch(`${API_URL}/api/v1/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      setStatus(res.ok ? 'success' : 'error');
    } catch {
      setStatus('error');
    }
  };

  return (
    <Container maxWidth="sm" sx={{ py: 8 }}>
      <Typography variant="h3" sx={{ fontWeight: 700, mb: 2 }}>Contact Us</Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
        Have questions about BrightPath? We would love to hear from you.
      </Typography>

      {status === 'success' ? (
        <Alert severity="success" sx={{ mb: 2 }}>
          Thank you! We will get back to you within 24 hours.
        </Alert>
      ) : (
        <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField name="name" label="Name" required fullWidth />
          <TextField name="email" label="Email" type="email" required fullWidth />
          <TextField name="schoolName" label="School Name" fullWidth />
          <TextField name="message" label="Message" multiline rows={4} required fullWidth />
          {status === 'error' && (
            <Alert severity="error">Something went wrong. Please try again or email us directly.</Alert>
          )}
          <Button variant="contained" size="large" type="submit" disabled={status === 'loading'}>
            {status === 'loading' ? 'Sending...' : 'Send Message'}
          </Button>
        </Box>
      )}

      <Box sx={{ mt: 4, pt: 4, borderTop: 1, borderColor: 'divider' }}>
        <Typography variant="body2" color="text.secondary">
          Reach us at{' '}
          <Typography
            component="a"
            href="mailto:support@brightpath.school"
            variant="body2"
            sx={{ color: 'primary.main', textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
          >
            support@brightpath.school
          </Typography>
        </Typography>
      </Box>
    </Container>
  );
}
