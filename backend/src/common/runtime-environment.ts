/**
 * INV-SEC-057 — development-only behaviour is an explicit opt-in.
 *
 * Echoing a verification code, honouring a localhost credentialed origin,
 * simulating an email or SMS as delivered, and the dev/test utility routes are
 * enabled only when NODE_ENV is EXACTLY `development` or `test`. An unset,
 * empty or unrecognised value behaves as production: a deployment that forgets
 * NODE_ENV must never fall into development mode.
 */
export function isExplicitDevelopmentOrTest(
  nodeEnv: string | undefined = process.env.NODE_ENV,
): boolean {
  return nodeEnv === 'development' || nodeEnv === 'test';
}
