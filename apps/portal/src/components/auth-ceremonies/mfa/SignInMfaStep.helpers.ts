export const SIGN_IN_MFA_COPY = {
  intro: 'Your school requires a second step. Enter the 6-digit code from your authenticator app.',
  chooseFactor: 'Choose an authenticator',
  unnamed: (n: number) => `Authenticator ${n}`,
  loading: 'Loading your authenticators…',
  cancel: 'Cancel and sign out',
  retryLoad: 'Try again',
  noFactor: 'Set up two authenticator apps or devices to finish signing in.',
} as const;
