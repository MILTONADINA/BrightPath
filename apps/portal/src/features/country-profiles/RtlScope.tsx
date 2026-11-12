/**
 * RtlScope: text direction for profile-owned content (for example Arabic).
 *
 * UI chrome mirroring is owned app-wide by components/DirectionProvider
 * (i18n language, emotion cache with stylis-plugin-rtl, theme direction), and
 * per the UX Content section it switches only when an RTL UI language is
 * enabled. This scope sets `dir` only on the region that shows profile data
 * and sample values, from the selected profile's declared direction; with no
 * declared direction it uses `dir="auto"` so each value keeps its own script
 * direction. It never defaults a profile to a direction.
 */
import Box from '@mui/material/Box';
import type { TextDirection } from './types';

export function RtlScope({ direction, children }: { direction?: TextDirection | null; children: React.ReactNode }) {
  const dir = direction === 'rtl' || direction === 'ltr' ? direction : 'auto';
  return (
    <Box dir={dir} data-testid="profile-direction-scope" data-direction={dir}>
      {children}
    </Box>
  );
}
