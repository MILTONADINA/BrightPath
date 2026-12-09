// Isolated future-RTL preservation fixture, not locale activation or a shipped route.
import { createRoot } from 'react-dom/client';
import { CacheProvider } from '@emotion/react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CssBaseline from '@mui/material/CssBaseline';
import { DirectionProvider } from '@/components/DirectionProvider';
import { cspEmotionCache } from '@/lib/csp-emotion-cache';
import i18n from '@/i18n/config';

const root = document.getElementById('root');
if (!root) throw new Error('missing style fixture root');
createRoot(root).render(
  <CacheProvider value={cspEmotionCache}>
    <DirectionProvider>
      <CssBaseline />
      <Box
        data-testid="mirrored"
        sx={{ ml: '24px', mr: '0px', p: '16px', color: 'rgb(12, 34, 56)' }}
      >
        Readable MUI text
      </Box>
      <Button onClick={() => i18n.emit('languageChanged', 'ar')}>Exercise RTL cache</Button>
    </DirectionProvider>
  </CacheProvider>
);
