'use client';

import { useState, FormEvent } from 'react';
import { Container, Typography, Box, TextField, Button, Alert, Grid } from '@mui/material';
import EmailIcon from '@mui/icons-material/Email';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import AccessTimeIcon from '@mui/icons-material/AccessTime';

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
    <Box>
      {/* Dark hero */}
      <Box sx={{ bgcolor: '#0A0A0A', color: '#FFFFFF', py: { xs: 8, md: 10 }, textAlign: 'center' }}>
        <Container maxWidth="md">
          <Typography variant="h3" sx={{ fontWeight: 800, mb: 2, letterSpacing: '-0.02em' }}>
            Contact Us
          </Typography>
          <Typography variant="h6" sx={{ color: 'rgba(255,255,255,0.5)', fontWeight: 400 }}>
            Have questions about BrightPath? We would love to hear from you.
          </Typography>
        </Container>
      </Box>

      {/* Form section — white */}
      <Container maxWidth="lg" sx={{ py: { xs: 6, md: 10 } }}>
        <Grid container spacing={6}>
          {/* Form */}
          <Grid size={{ xs: 12, md: 7 }}>
            {status === 'success' ? (
              <Alert
                severity="success"
                sx={{
                  mb: 2,
                  borderRadius: 2,
                  bgcolor: 'rgba(0,166,107,0.08)',
                  border: '1px solid rgba(0,166,107,0.2)',
                }}
              >
                Thank you! We will get back to you within 24 hours.
              </Alert>
            ) : (
              <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                <Typography variant="h5" sx={{ fontWeight: 700, mb: 1, color: '#0A0A0A' }}>
                  Send us a message
                </Typography>
                <TextField
                  name="name"
                  label="Name"
                  required
                  fullWidth
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 2,
                    },
                  }}
                />
                <TextField
                  name="email"
                  label="Email"
                  type="email"
                  required
                  fullWidth
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 2,
                    },
                  }}
                />
                <TextField
                  name="schoolName"
                  label="School Name"
                  fullWidth
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 2,
                    },
                  }}
                />
                <TextField
                  name="message"
                  label="Message"
                  multiline
                  rows={4}
                  required
                  fullWidth
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 2,
                    },
                  }}
                />
                {status === 'error' && (
                  <Alert severity="error" sx={{ borderRadius: 2 }}>
                    Something went wrong. Please try again or email us directly.
                  </Alert>
                )}
                <Button
                  variant="contained"
                  size="large"
                  type="submit"
                  disabled={status === 'loading'}
                  sx={{
                    bgcolor: '#0A0A0A',
                    color: '#FFFFFF',
                    textTransform: 'none',
                    borderRadius: 2,
                    fontWeight: 600,
                    py: 1.5,
                    '&:hover': { bgcolor: '#222222' },
                  }}
                >
                  {status === 'loading' ? 'Sending...' : 'Send Message'}
                </Button>
              </Box>
            )}
          </Grid>

          {/* Contact info sidebar */}
          <Grid size={{ xs: 12, md: 5 }}>
            <Box
              sx={{
                bgcolor: '#0A0A0A',
                borderRadius: 3,
                p: 4,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <Typography variant="h5" sx={{ fontWeight: 700, color: '#FFFFFF', mb: 1 }}>
                Get in touch
              </Typography>

              <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                <EmailIcon sx={{ color: '#0066CC', mt: 0.3 }} />
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#FFFFFF', mb: 0.5 }}>
                    Email
                  </Typography>
                  <Typography
                    component="a"
                    href="mailto:support@brightpath.school"
                    variant="body2"
                    sx={{
                      color: 'rgba(255,255,255,0.55)',
                      textDecoration: 'none',
                      '&:hover': { color: '#FFFFFF' },
                    }}
                  >
                    support@brightpath.school
                  </Typography>
                </Box>
              </Box>

              <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                <LocationOnIcon sx={{ color: '#0066CC', mt: 0.3 }} />
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#FFFFFF', mb: 0.5 }}>
                    Serving
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.55)' }}>
                    Schools across 54 African countries
                  </Typography>
                </Box>
              </Box>

              <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                <AccessTimeIcon sx={{ color: '#0066CC', mt: 0.3 }} />
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#FFFFFF', mb: 0.5 }}>
                    Response time
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.55)' }}>
                    Within 24 hours on business days
                  </Typography>
                </Box>
              </Box>
            </Box>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}
