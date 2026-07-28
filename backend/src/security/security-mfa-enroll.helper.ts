/**
 * TOTP enrolment primitives.
 *
 * Kept out of the controller so the HTTP layer stays a thin adapter (and under
 * the 150-line controller cap): generating a shared secret and rendering its
 * otpauth QR code is domain work, not request handling.
 */
export interface TotpEnrolment {
  secret: string;
  qrCode: string;
}

/**
 * Generate a fresh TOTP secret and the scannable otpauth QR for it.
 *
 * otplib and qrcode are imported dynamically to keep them out of the cold-start
 * path — MFA enrolment is rare and both are comparatively heavy.
 */
export async function generateTotpEnrolment(
  userId: string,
  issuer = 'BrightPath',
): Promise<TotpEnrolment> {
  const otplib = await import('otplib');
  const QRCode = await import('qrcode');

  const secret = otplib.generateSecret();
  const otpauth = otplib.generateURI({ issuer, label: userId, secret });
  return { secret, qrCode: await QRCode.toDataURL(otpauth) };
}
