import type { SxProps, Theme } from '@mui/material/styles';

export const lmsTouchTarget = {
  minHeight: 48,
  minWidth: 48,
  px: 2,
  whiteSpace: 'normal',
  textAlign: 'start',
  lineHeight: 1.4,
  '&:focus-visible': { outline: '3px solid', outlineOffset: 2 },
} satisfies SxProps<Theme>;
