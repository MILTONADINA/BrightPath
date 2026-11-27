/**
 * FR-004 / US-05.4 message catalogue for the provider-owned TOTP ceremony.
 *
 * Every user-visible string of the portal MFA surface lives here, keyed by id,
 * so later locales add translations without code changes (spec: Localisation
 * and RTL readiness). Texts quoted in the feature spec's content table are
 * copied verbatim. No message ever interpolates a factor secret, code,
 * otpauth URI or factor id.
 */
export const MFA_MESSAGES = {
  title: 'Two-step sign-in',
  intro:
    'Your role needs a second step to protect your school. Set up your authenticator app to continue.',
  twoFactorRule:
    'Set up two authenticator apps or devices. If you lose one, you can still sign in with the other.',
  progress: (verified: number, required: number) =>
    `${Math.min(verified, required)} of ${required} authenticators set up`,
  complete: 'Both authenticators are set up. You can replace or remove one at any time.',
  onlineOnly: 'Setting up two-step sign-in needs an internet connection. Nothing is stored on this device.',
  offline: "You're offline. Nothing was saved. Reconnect and try again.",
  nameLabel: 'Authenticator name',
  nameHelp: 'A name you will recognise, for example "Work phone".',
  start: 'Set up authenticator app',
  startReplacement: 'Set up the replacement authenticator',
  scanTitle: 'Scan this code with your authenticator app',
  scanHelp:
    'This code and key are shown once. They are not saved and will not be shown again after you leave this step.',
  qrAlt: 'QR code for adding BrightPath to your authenticator app',
  qrUnavailable: 'The QR code could not be drawn. Enter the setup key below instead.',
  secretLabel: 'Setup key (enter it in your app if you cannot scan)',
  openInApp: 'Open in authenticator app on this device',
  nextStep: 'Next: enter the 6-digit code your app shows for BrightPath.',
  codeLabel: '6-digit code from your authenticator app',
  codeHelp: 'You can paste the code. Spaces are ignored.',
  verify: 'Verify code',
  cancelEnrolment: 'Cancel this set-up',
  verified: 'Authenticator verified.',
  factorsHeading: 'Authenticators set up on this page',
  factorsEmpty: 'No authenticator has been set up on this page yet.',
  factorsScope:
    'Only authenticators set up during this visit are listed here. Signing in again starts a new list.',
  pendingChip: 'Not verified',
  verifiedChip: 'Verified',
  replace: 'Replace',
  remove: 'Remove',
  removeTitle: 'Remove this authenticator?',
  removeBody:
    'Removing it signs you out everywhere. You will need your other authenticator to sign in again.',
  removeConfirm: 'Remove and sign out',
  keep: 'Keep it',
  replaceTitle: 'Replace this authenticator',
  replaceBody:
    'Set up and verify the new authenticator first. The old one is then removed and you are signed out everywhere.',
  signedOut:
    'Your authenticators changed, so every session has ended. Sign in again with one of your authenticators.',
  signInAgain: 'Sign in again',
  lostTitle: 'Lost your phone or authenticator app?',
  lostBody:
    "Use your second device or app. If you have lost both, contact your school's BrightPath operator to verify you out of band.",
  lostSteps: [
    'Sign in with your other authenticator.',
    'Open this page and choose Replace on the lost authenticator.',
    'If you have lost both, your operator verifies you out of band and resets your sign-in. No text-message or email code is offered.',
  ],
  noWeakerFactor: 'Only an authenticator app can be used. Text-message and email codes are not offered.',
  errors: {
    'step-up': 'Please confirm your identity to continue. Sign in again, then retry.',
    'concurrent-setup':
      'Another set-up is already in progress. Finish or cancel it, then try again.',
    'no-weaker-fallback':
      'Only an authenticator app can be used. Text-message and email codes are not offered.',
    'last-factor': 'Add another authenticator before removing this one.',
    'code-rejected': 'That code was not accepted. Wait for a new code and try again.',
    disabled: 'This option is not available.',
    throttled: 'Too many attempts. Please wait a few minutes and try again.',
    unavailable: 'Two-step sign-in is unavailable right now. Nothing was changed. Try again shortly.',
    'not-confirmed':
      'We could not confirm whether that worked. Try again: repeating it is safe and will not do it twice.',
    offline: "You're offline. Nothing was saved. Reconnect and try again.",
    generic: 'This request could not be completed. Please try again.',
  },
} as const;

export type MfaErrorKind = keyof typeof MFA_MESSAGES.errors;
