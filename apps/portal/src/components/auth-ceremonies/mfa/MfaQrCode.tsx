/**
 * Draws the one-time otpauth URI as a QR image, entirely in the browser.
 *
 * The URI is never sent anywhere (no QR web service), never logged and never
 * cached: the data URL lives only in this component's state and is dropped on
 * unmount. The encoder is loaded lazily so the auth route stays small. If it
 * cannot load, the setup key text (rendered by the caller) is the fallback.
 */
import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { MFA_MESSAGES } from './mfa-messages';

interface Props {
  otpauthUri: string;
  size?: number;
}

export function MfaQrCode({ otpauthUri, size = 200 }: Props) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    setDataUrl(null);
    setFailed(false);
    import('qrcode')
      .then((mod) => {
        // CJS interop: the encoder may arrive as named exports or on `default`.
        const encoder = (mod as unknown as { default?: typeof mod }).default ?? mod;
        return encoder.toDataURL(otpauthUri, { errorCorrectionLevel: 'M', margin: 1, width: size });
      })
      .then((url) => {
        if (live) setDataUrl(url);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
      setDataUrl(null);
    };
  }, [otpauthUri, size]);

  if (failed) {
    return (
      <Typography role="note" sx={{ color: 'text.secondary' }}>
        {MFA_MESSAGES.qrUnavailable}
      </Typography>
    );
  }
  if (!dataUrl) {
    return <CircularProgress size={24} aria-label="Drawing QR code" />;
  }
  return (
    <Box
      component="img"
      src={dataUrl}
      alt={MFA_MESSAGES.qrAlt}
      width={size}
      height={size}
      sx={{ display: 'block', maxWidth: '100%', height: 'auto', bgcolor: 'common.white', p: 1, borderRadius: 1 }}
    />
  );
}
