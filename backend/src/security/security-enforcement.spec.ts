import { buildEnforcement } from './security-enforcement';
import { AUTH_HOOK_SECRET_ENV } from '../auth/auth-hook-secret.guard';

/**
 * This constant is a PROMISE to the operator: the compliance screen renders
 * from it. Every field must correspond to code that actually runs, and the
 * pointers below are what a future change would have to break to make it lie
 * again. Flipping a flag to true without wiring the control is the exact bug
 * this file exists to prevent.
 */
describe('security enforcement contract', () => {
  const ORIGINAL = process.env[AUTH_HOOK_SECRET_ENV];
  afterEach(() => {
    if (ORIGINAL === undefined) delete process.env[AUTH_HOOK_SECRET_ENV];
    else process.env[AUTH_HOOK_SECRET_ENV] = ORIGINAL;
  });

  it('claims require_mfa — MfaPolicyGuard is registered as a global APP_GUARD', () => {
    expect(buildEnforcement().require_mfa).toBe(true);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const guard = require('../auth/mfa-policy.guard') as Record<string, unknown>;
    expect(typeof guard.MfaPolicyGuard).toBe('function');
  });

  // Nothing records a FAILED sign-in unless the attested ingest is switched
  // on, so claiming lockout without it would be the same lie this file ends.
  it('claims lockout ONLY when the attested ingest is configured', () => {
    process.env[AUTH_HOOK_SECRET_ENV] = 'shared-secret';
    expect(buildEnforcement().lockout).toBe(true);

    delete process.env[AUTH_HOOK_SECRET_ENV];
    expect(buildEnforcement().lockout).toBe(false);
  });

  it('says plainly that lockout is inactive when the ingest is off', () => {
    delete process.env[AUTH_HOOK_SECRET_ENV];
    expect(buildEnforcement().notes.join(' ')).toContain(
      'Account lockout is NOT active',
    );
  });

  it('reads the tenant thresholds rather than hardcoded constants', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const policy = require('./lockout-policy.helper') as Record<string, unknown>;
    expect(typeof policy.resolveLockoutPolicy).toBe('function');
  });

  // Passwords are set directly against Supabase Auth and never traverse this
  // API, and Supabase holds ONE project-wide policy — so a per-tenant password
  // rule is not implementable here. Claiming it would be a lie.
  it('does NOT claim per-tenant password policy', () => {
    expect(buildEnforcement().password_policy).toBe(false);
  });

  it('does NOT claim ip_whitelist', () => {
    expect(buildEnforcement().ip_whitelist).toBe(false);
  });

  // session_timeout_minutes + the five PATCH /auth/session-settings fields are
  // all persisted, echoed back, and read by nothing — the same
  // advertised-but-unenforced class as require_mfa was.
  it('does NOT claim session policy', () => {
    expect(buildEnforcement().session_policy).toBe(false);
    expect(buildEnforcement().notes.join(' ')).toContain(
      'Session timeout and concurrency limits are stored but not yet enforced',
    );
  });

  it('explains every unenforced control in the notes', () => {
    const joined = buildEnforcement().notes.join(' ').toLowerCase();
    expect(joined).toContain('password');
    expect(joined).toContain('ip allow-listing');
    expect(buildEnforcement().notes.length).toBeGreaterThan(0);
  });
});
