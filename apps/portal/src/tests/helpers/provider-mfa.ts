import { fireEvent, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { bffMfaTransport } from '@/components/auth-ceremonies/mfa/mfa-transport';

export function mockProviderMfa() {
  let sequence = 0;
  const enroll = vi.spyOn(bffMfaTransport, 'enroll').mockImplementation(async () => ({
    factor_id: `factor-${++sequence}`,
    otpauth_uri: 'otpauth://totp/BrightPath:test?secret=JBSWY3DPEHPK3PXP&issuer=BrightPath',
  }));
  const challenge = vi.spyOn(bffMfaTransport, 'challenge').mockResolvedValue({
    status: 'verified', reauthentication_required: false,
  });
  const remove = vi.spyOn(bffMfaTransport, 'remove').mockResolvedValue({
    status: 'removed', reauthentication_required: false,
  });
  const verify = vi.spyOn(bffMfaTransport, 'verify').mockResolvedValue({
    status: 'ACTIVATED', reauthentication_required: false,
  });
  return { enroll, verify, challenge, remove };
}

export async function startAuthenticator(name = 'Work phone') {
  fireEvent.change(screen.getByLabelText(/Authenticator name/), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: 'Set up authenticator app' }));
  return screen.findByRole('textbox', { name: '6-digit code from your authenticator app' });
}

export async function verifyAuthenticator(name = 'Work phone') {
  const input = await startAuthenticator(name);
  fireEvent.change(input, { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Verify code' }));
  await screen.findByText(name);
}
