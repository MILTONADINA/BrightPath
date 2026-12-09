import Box from '@mui/material/Box';

interface Props {
  handleRejectOptional(): void;
  handleAcceptAll(): void;
  onCustomize(): void;
}

export function CookieConsentBanner({ handleRejectOptional, handleAcceptAll, onCustomize }: Props) {
  return (
    <Box
      sx={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 50,
        bgcolor: 'background.paper',
        borderTop: 2,
        borderColor: 'divider',
        boxShadow: 3,
        p: { xs: 2, md: 3 },
      }}
    >
      <Box sx={{ maxWidth: '80rem', mx: 'auto' }}>
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', md: 'row' },
            alignItems: { xs: 'flex-start', md: 'center' },
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          <Box sx={{ flex: 1 }}>
            <Box
              component="h3"
              sx={{ fontSize: '1.125rem', fontWeight: 600, color: 'grey.900', mb: 1 }}
            >
              We value your privacy
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'grey.600' }}>
              We use cookies to enhance your experience, analyze site traffic, and personalize
              content. You can customize your preferences or accept all cookies.{' '}
              <Box
                component="a"
                href="/privacy"
                sx={{ color: 'info.main', '&:hover': { textDecoration: 'underline' } }}
                target="_blank"
                rel="noopener noreferrer"
              >
                Learn more
              </Box>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Box
              component="button"
              onClick={handleRejectOptional}
              sx={{
                px: 2,
                py: 1,
                fontSize: '0.875rem',
                fontWeight: 500,
                color: 'grey.700',
                bgcolor: 'grey.100',
                borderRadius: 1,
                transition: 'color 150ms, background-color 150ms',
                '&:hover': { bgcolor: 'grey.200' },
              }}
            >
              Reject Optional
            </Box>
            <Box
              component="button"
              onClick={onCustomize}
              sx={{
                px: 2,
                py: 1,
                fontSize: '0.875rem',
                fontWeight: 500,
                color: 'grey.700',
                bgcolor: 'grey.100',
                borderRadius: 1,
                transition: 'color 150ms, background-color 150ms',
                '&:hover': { bgcolor: 'grey.200' },
              }}
            >
              Customize
            </Box>
            <Box
              component="button"
              onClick={handleAcceptAll}
              sx={{
                px: 2,
                py: 1,
                fontSize: '0.875rem',
                fontWeight: 500,
                color: 'common.white',
                bgcolor: 'info.main',
                borderRadius: 1,
                transition: 'color 150ms, background-color 150ms',
                '&:hover': { bgcolor: 'info.dark' },
              }}
            >
              Accept All
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
