'use client';

import { useRef, useState, FormEvent } from 'react';
import { Container, Typography, Box, TextField, Button, Alert, Grid } from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import EmailIcon from '@mui/icons-material/Email';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import { API_BASE_URL } from '@/lib/constants';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTACT_MAX_LENGTH = {
  name: 200,
  schoolName: 200,
  message: 1000,
} as const;

export default function ContactPage() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const pendingSubmission = useRef<{ payload: string; key: string } | null>(
    null,
  );

  const validate = (fields: {
    name: string;
    email: string;
    schoolName: string;
    message: string;
  }) => {
    const errors: Record<string, string> = {};

    if (fields.name.length < 2) {
      errors.name = 'Name must be at least 2 characters.';
    } else if (fields.name.length > CONTACT_MAX_LENGTH.name) {
      errors.name = 'Name must be 200 characters or fewer.';
    }
    if (!EMAIL_REGEX.test(fields.email)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (fields.schoolName.length > CONTACT_MAX_LENGTH.schoolName) {
      errors.schoolName = 'School name must be 200 characters or fewer.';
    }
    if (fields.message.length < 10) {
      errors.message = 'Message must be at least 10 characters.';
    } else if (fields.message.length > CONTACT_MAX_LENGTH.message) {
      errors.message = 'Message must be 1000 characters or fewer.';
    }

    return errors;
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFieldErrors({});

    const form = new FormData(e.currentTarget);
    const name = (form.get('name') as string).trim();
    const email = (form.get('email') as string).trim();
    const schoolName = (form.get('schoolName') as string).trim();
    const message = (form.get('message') as string).trim();

    const errors = validate({ name, email, schoolName, message });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setStatus('loading');

    const payload = JSON.stringify({ name, email, schoolName, message });
    const submission =
      pendingSubmission.current?.payload === payload
        ? pendingSubmission.current
        : { payload, key: crypto.randomUUID() };
    pendingSubmission.current = submission;

    try {
      const res = await fetch(`${API_BASE_URL}/contact`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Idempotency-Key': submission.key,
        },
        body: payload,
      });
      if (res.ok) pendingSubmission.current = null;
      setStatus(res.ok ? 'success' : 'error');
    } catch {
      setStatus('error');
    }
  };

  return (
    <Box>
      {/* Hero — white */}
      <Box sx={{ bgcolor: '#FFFFFF', py: { xs: 8, md: 10 }, textAlign: 'center' }}>
        <Container maxWidth="md">
          <Typography variant="h1" sx={{ fontWeight: 800, mb: 2, letterSpacing: '-0.03em', color: '#0A0A0A', fontSize: { xs: '2.2rem', sm: '2.8rem', md: '3rem' } }}>
            Contact Us
          </Typography>
          <Typography variant="body1" sx={{ color: '#6B7280', fontSize: { xs: '1rem', md: '1.15rem' } }}>
            Have questions about BrightPath or early access? We would love to
            hear from you.
          </Typography>
        </Container>
      </Box>

      {/* Form section — white */}
      <Container maxWidth="lg" sx={{ py: { xs: 8, md: 10 } }}>
        <Grid container spacing={6}>
          {/* Form */}
          <Grid size={{ xs: 12, md: 7 }}>
            {status === 'success' ? (
              <Alert
                severity="success"
                icon={<CheckCircleOutlineIcon sx={{ color: '#0A0A0A' }} />}
                sx={{
                  mb: 2,
                  borderRadius: 2,
                  bgcolor: 'rgba(10, 10, 10, 0.04)',
                  border: '1px solid rgba(10, 10, 10, 0.12)',
                  color: 'text.primary',
                  '& .MuiAlert-message': { color: 'text.primary' },
                }}
              >
                Thank you! We will reply by email.
              </Alert>
            ) : (
              <Box
                component="form"
                action={`${API_BASE_URL}/contact`}
                method="post"
                onSubmit={handleSubmit}
                sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}
              >
                <Typography variant="h2" sx={{ fontWeight: 700, mb: 1, color: '#0A0A0A', fontSize: { xs: '1.5rem', md: '1.75rem' } }}>
                  Send us a message
                </Typography>
                <TextField
                  name="name"
                  label="Name"
                  required
                  fullWidth
                  error={!!fieldErrors.name}
                  helperText={fieldErrors.name}
                  slotProps={{
                    htmlInput: { maxLength: CONTACT_MAX_LENGTH.name },
                  }}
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
                  error={!!fieldErrors.email}
                  helperText={fieldErrors.email}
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
                  error={!!fieldErrors.schoolName}
                  helperText={fieldErrors.schoolName}
                  slotProps={{
                    htmlInput: { maxLength: CONTACT_MAX_LENGTH.schoolName },
                  }}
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
                  error={!!fieldErrors.message}
                  helperText={fieldErrors.message}
                  slotProps={{
                    htmlInput: { maxLength: CONTACT_MAX_LENGTH.message },
                  }}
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
                bgcolor: '#FFFFFF',
                border: '1px solid rgba(0,0,0,0.08)',
                borderRadius: 2,
                p: 3,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <Typography variant="h2" sx={{ fontWeight: 700, color: '#0A0A0A', mb: 1, fontSize: { xs: '1.5rem', md: '1.75rem' } }}>
                Get in touch
              </Typography>

              <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                <EmailIcon aria-hidden="true" sx={{ color: '#0A0A0A', mt: 0.3 }} />
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#0A0A0A', mb: 0.5 }}>
                    Email
                  </Typography>
                  <Typography
                    component="a"
                    href="mailto:miltonadina@gmail.com"
                    variant="body2"
                    sx={{
                      color: '#6B7280',
                      textDecoration: 'none',
                      '&:hover': { color: '#0A0A0A' },
                    }}
                  >
                    miltonadina@gmail.com
                  </Typography>
                </Box>
              </Box>

              <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                <LocationOnIcon aria-hidden="true" sx={{ color: '#0A0A0A', mt: 0.3 }} />
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#0A0A0A', mb: 0.5 }}>
                    Early access
                  </Typography>
                  <Typography variant="body2" sx={{ color: '#6B7280' }}>
                    By agreement with each participating school
                  </Typography>
                </Box>
              </Box>

              <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                <AccessTimeIcon aria-hidden="true" sx={{ color: '#0A0A0A', mt: 0.3 }} />
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#0A0A0A', mb: 0.5 }}>
                    Replies
                  </Typography>
                  <Typography variant="body2" sx={{ color: '#6B7280' }}>
                    We read every message and reply by email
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
