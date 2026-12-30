/** Refusals of these routes that the shared admissions reader does not name. */
const REFUSALS: Record<string, string> = {
  'PROFILE.CAPABILITY.NOT_GRANTED': 'You do not have access to this.',
  'LIFECYCLE.STEP_UP.REQUIRED': 'Confirm your identity again to do this.',
};

export const refusalText = (code: string | null | undefined): string | undefined =>
  code ? REFUSALS[code] : undefined;
