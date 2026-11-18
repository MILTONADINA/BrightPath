import { BadRequestException, Logger } from '@nestjs/common';
import { authProvisioningFailure } from './auth-provisioning-error.helper';

const GENERIC =
  'Could not provision the account with the authentication provider. Please retry; if it persists, contact support.';
const DUPLICATE = 'An account already exists for this email address';

describe('authProvisioningFailure (INV-SEC-005: provider prose never reaches the caller)', () => {
  let logged: string[];
  beforeEach(() => {
    logged = [];
    jest.spyOn(Logger.prototype, 'error').mockImplementation((m: unknown) => {
      logged.push(String(m));
    });
  });
  afterEach(() => jest.restoreAllMocks());

  it.each(['email_exists', 'user_already_exists'])(
    'maps provider code %s to the duplicate-account message',
    (code) => {
      const e = authProvisioningFailure(
        { code, status: 422, message: 'secret-internal-subsystem' },
        'import',
      );
      expect(e).toBeInstanceOf(BadRequestException);
      expect(e.message).toBe(DUPLICATE);
    },
  );
  it.each([
    'A user with this email address has already been registered',
    'User already registered',
    'email already exists',
    'ALREADY   EXISTS',
  ])('recognises already-registered prose %j', (message) => {
    expect(authProvisioningFailure({ message }, 'import').message).toBe(
      DUPLICATE,
    );
  });
  it('anything else is a stable generic message that never echoes provider text', () => {
    const e = authProvisioningFailure(
      {
        message:
          'GoTrue v2.151 database connection pool exhausted for amina@school.example',
        status: 500,
        code: 'unexpected_failure',
      },
      'import',
    );
    expect(e.message).toBe(GENERIC);
    expect(JSON.stringify(e.getResponse())).not.toContain('GoTrue');
    expect(JSON.stringify(e.getResponse())).not.toContain('amina@');
  });
  it.each([null, undefined, {}])(
    'treats a missing or empty error %j as generic',
    (err) => {
      expect(authProvisioningFailure(err as never, 'import').message).toBe(
        GENERIC,
      );
    },
  );
  it('logs only context, status and code - never the message or the address', () => {
    authProvisioningFailure(
      {
        message: 'boom amina@school.example',
        status: 429,
        code: 'over_request_rate_limit',
      },
      'students.import',
    );
    authProvisioningFailure(undefined, 'staff.import');
    expect(logged).toEqual([
      'students.import: auth provisioning failed (status=429 code=over_request_rate_limit)',
      'staff.import: auth provisioning failed (status=unknown code=unknown)',
    ]);
    expect(logged.join('\n')).not.toContain('amina@');
  });
  it('returns, never throws, so callers choose when to throw', () => {
    expect(() =>
      authProvisioningFailure({ code: 'email_exists' }, 'x'),
    ).not.toThrow();
  });
});
