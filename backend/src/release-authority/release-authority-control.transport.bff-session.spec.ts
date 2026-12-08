/**
 * ADR-007 Amendment 4 ruling R1 / D3: the control-plane session reference is
 * the server-side web (BFF) session the BFF intake authenticated this
 * request's principal from. A bearer principal, a request field or a claim
 * never supplies it.
 */
import { ForbiddenException } from '@nestjs/common';
import { BffSessionAuthenticator } from '../auth/bff-session-authenticator';
import {
  CONTROL_SESSION_REQUIRED,
  operatorSession,
} from './release-authority-control.transport.helper';

const BFF_SESSION = '10000000-0000-4000-8000-00000000000a';
const binding = {
  sessionId: BFF_SESSION,
  userId: 'u-1',
  scope: 'identity' as const,
  tenantId: null,
  generation: 2,
};

async function bffPrincipal() {
  const material = { binding, credentials: { accessToken: 'at' } };
  const authenticator = new BffSessionAuthenticator(
    { load: async () => material } as never,
    {
      validateProviderAccessToken: async () => ({
        userId: 'u-1',
        tenant_id: null,
        sessionId: 'provider-session-from-the-jwt',
      }),
    } as never,
  );
  return authenticator.authenticate('handle');
}

const code = (fn: () => unknown) => {
  try {
    fn();
    return null;
  } catch (error) {
    return error instanceof ForbiddenException
      ? (error.getResponse() as { code: string }).code
      : 'OTHER';
  }
};

describe('control-plane session reference (ruling R1)', () => {
  it('is the BFF session id of a principal the BFF intake authenticated', async () => {
    const user = await bffPrincipal();
    expect(operatorSession({ user } as never)).toBe(BFF_SESSION);
  });

  it('never the JWT session id: a bearer principal has no reference', () => {
    expect(
      code(() =>
        operatorSession({
          user: { sub: 'u-1', sessionId: BFF_SESSION },
        } as never),
      ),
    ).toBe(CONTROL_SESSION_REQUIRED);
  });

  it('a copy of a BFF principal (not the intake object) has no reference', async () => {
    const user = await bffPrincipal();
    expect(code(() => operatorSession({ user: { ...user } } as never))).toBe(
      CONTROL_SESSION_REQUIRED,
    );
    expect(code(() => operatorSession({} as never))).toBe(
      CONTROL_SESSION_REQUIRED,
    );
  });
});
