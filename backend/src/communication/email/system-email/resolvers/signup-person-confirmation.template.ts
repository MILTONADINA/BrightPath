export const SIGNUP_PERSON_TEMPLATE_VERSION = 'signup-person-confirmation-v1';

export function signupPersonMessage(
  code: string,
  expiresAt: Date,
): { subject: string; html: string; text: string } {
  if (!/^\d{6}$/.test(code)) throw new Error('SELF_SIGNUP_CODE_INVALID');
  const expiry = expiresAt.toISOString();
  return {
    subject: 'Confirm your BrightPath registration',
    html: `<p>Your registration confirmation code is <strong>${code}</strong>.</p><p>It expires at ${expiry}. This confirms your email only, not access to a school. If you did not register, ignore this message.</p>`,
    text: `Your registration confirmation code is ${code}. It expires at ${expiry}. This confirms your email only, not access to a school. If you did not register, ignore this message.`,
  };
}
