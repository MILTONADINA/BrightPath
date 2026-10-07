import { HttpException } from '@nestjs/common';
import {
  accountExists,
  assertPasswordPolicy,
  CEREMONY_CODES,
  CEREMONY_ROUTE_ERRORS,
  ceremonyUnavailable,
  currentPasswordInvalid,
  invitationUnavailable,
  linkInvalid,
  passwordIndeterminate,
  passwordRejected,
  verificationLocked,
} from './bff-ceremony-errors.helper';

/**
 * INV-SEC-030: the outward answers of the identity ceremonies are a closed,
 * published set. The portal switches on these codes (and checks its mapping
 * against the OpenAPI document), so a code that exists but is not published, or
 * is published for no route, is a contract defect.
 */
function body(error: HttpException): Record<string, unknown> {
  return error.getResponse() as Record<string, unknown>;
}

describe('INV-SEC-030 ceremony error answers', () => {
  it.each([
    ['linkInvalid', linkInvalid(), 401, CEREMONY_CODES.linkInvalid],
    [
      'ceremonyUnavailable',
      ceremonyUnavailable(),
      503,
      CEREMONY_CODES.unavailable,
    ],
    [
      'passwordRejected',
      passwordRejected(),
      400,
      CEREMONY_CODES.passwordRejected,
    ],
    [
      'passwordIndeterminate',
      passwordIndeterminate(),
      503,
      CEREMONY_CODES.passwordIndeterminate,
    ],
    [
      'currentPasswordInvalid',
      currentPasswordInvalid(),
      401,
      CEREMONY_CODES.currentPasswordInvalid,
    ],
    [
      'verificationLocked',
      verificationLocked(),
      429,
      CEREMONY_CODES.verificationLocked,
    ],
    ['accountExists', accountExists(), 409, CEREMONY_CODES.accountExists],
    [
      'invitationUnavailable',
      invitationUnavailable('Ask your administrator.'),
      403,
      CEREMONY_CODES.invitationUnavailable,
    ],
  ])(
    '%s answers its fixed status and machine-readable code',
    (_name, error, status, code) => {
      expect(error.getStatus()).toBe(status);
      expect(body(error).code).toBe(code);
      expect(body(error).statusCode).toBe(status);
      expect(typeof body(error).message).toBe('string');
    },
  );

  it('never names a token, a provider or an account in a message', () => {
    for (const error of [
      linkInvalid(),
      ceremonyUnavailable(),
      passwordRejected(),
      passwordIndeterminate(),
      currentPasswordInvalid(),
      verificationLocked(),
      accountExists(),
    ])
      expect(String(body(error).message)).not.toMatch(
        /token|supabase|gotrue|jwt|provider|stack|exception|@/i,
      );
  });

  it('carries the invitation message it is given and nothing else', () => {
    expect(body(invitationUnavailable('Custom words')).message).toBe(
      'Custom words',
    );
  });

  it('checks the password policy locally and lists the rules a weak password broke', () => {
    expect(() =>
      assertPasswordPolicy('Correct-Horse-Battery-9!'),
    ).not.toThrow();
    let thrown: HttpException | undefined;
    try {
      assertPasswordPolicy('short');
    } catch (error) {
      thrown = error as HttpException;
    }
    expect(thrown?.getStatus()).toBe(400);
    expect(Array.isArray(body(thrown!).errors)).toBe(true);
    expect((body(thrown!).errors as string[]).length).toBeGreaterThan(0);
  });
});

describe('INV-SEC-030 published ceremony error codes', () => {
  const all = Object.values(CEREMONY_CODES);
  const published = new Set(Object.values(CEREMONY_ROUTE_ERRORS).flat());

  it('publishes every code the ceremonies can answer on at least one route', () => {
    expect([...published].sort()).toEqual([...all].sort());
  });

  it('publishes only known codes, each once per route', () => {
    for (const [route, codes] of Object.entries(CEREMONY_ROUTE_ERRORS)) {
      expect(new Set(codes).size).toBe(codes.length);
      for (const code of codes) expect(all).toContain(code);
      expect(codes.length).toBeGreaterThan(0);
      expect(route.length).toBeGreaterThan(0);
    }
  });

  it('answers a recoverable refusal on every route that redeems a credential', () => {
    for (const route of ['credentialLink', 'passwordChange'] as const) {
      expect(CEREMONY_ROUTE_ERRORS[route]).toContain(
        CEREMONY_CODES.passwordRejected,
      );
      expect(CEREMONY_ROUTE_ERRORS[route]).toContain(
        CEREMONY_CODES.passwordIndeterminate,
      );
    }
  });
});
