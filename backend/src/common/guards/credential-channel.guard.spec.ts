/**
 * Feature 35 FR-010 / US-35.3 (BP-BLUEPRINT-0008-AC-001): a Bearer request to
 * an operation whose catalogue entry names only BFF_SESSION, or a request with
 * cookie plus Bearer, is rejected before any business effect; the channel is
 * never read from a header, query, claim or payload (ADR-007-A7).
 * Written by the feature-35 coder; not yet run (owner order 2026-11-10).
 */
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  CredentialChannelGuard,
  presentedCredentials,
} from './credential-channel.guard';
import { CredentialChannels } from './credential-channel.decorator';

jest.mock('../../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: jest.fn(() => false),
}));
import { hasValidatedBffPrincipal } from '../../auth/bff-request-intake.guard';

const COOKIE = '__Host-bp_session=opaque-handle';

class PortalOnly {
  @CredentialChannels('BFF_SESSION')
  status(): string {
    return 'handler-ran';
  }
}
class BothChannels {
  @CredentialChannels('BFF_SESSION', 'BEARER')
  read(): string {
    return 'handler-ran';
  }
}
class Uncatalogued {
  legacy(): string {
    return 'handler-ran';
  }
}

function ctx(
  cls: new () => object,
  method: string,
  headers: Record<string, string>,
  query: Record<string, string> = {},
  body: unknown = {},
): ExecutionContext {
  const request = { headers, query, body };
  const handler = (cls.prototype as Record<string, unknown>)[method];
  return {
    getClass: () => cls,
    getHandler: () => handler,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('FR-010 / US-35.3 CredentialChannelGuard', () => {
  const guard = new CredentialChannelGuard(new Reflector());
  const warn = jest
    .spyOn(
      (guard as unknown as { logger: { warn: () => void } }).logger,
      'warn',
    )
    .mockImplementation(() => undefined);

  beforeEach(() => {
    warn.mockClear();
    (hasValidatedBffPrincipal as jest.Mock).mockReturnValue(false);
  });

  it('FR-010: rejects a Bearer request to a BFF_SESSION-only operation before the handler', () => {
    // A guard that throws stops Nest before the route handler is invoked.
    let thrown: unknown;
    try {
      guard.canActivate(
        ctx(PortalOnly, 'status', { authorization: 'Bearer valid.jwt.token' }),
      );
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    expect((thrown as DomainException).code).toBe(
      ErrorCode.AUTH_CREDENTIAL_CHANNEL_NOT_ADMITTED,
    );
    expect((thrown as DomainException).getStatus()).toBe(403);
  });

  it('FR-010: rejects cookie plus Bearer as mixed credentials', () => {
    let thrown: unknown;
    try {
      guard.canActivate(
        ctx(BothChannels, 'read', {
          cookie: COOKIE,
          authorization: 'Bearer x',
        }),
      );
    } catch (e) {
      thrown = e;
    }
    expect((thrown as DomainException).code).toBe(
      ErrorCode.AUTH_CREDENTIAL_MIXED,
    );
  });

  it('US-35.3: admits the portal cookie on a BFF_SESSION-only operation', () => {
    (hasValidatedBffPrincipal as jest.Mock).mockReturnValue(true);
    expect(
      guard.canActivate(ctx(PortalOnly, 'status', { cookie: COOKIE })),
    ).toBe(true);
  });

  it('US-35.3: admits Bearer where the entry names BEARER (test catalogue)', () => {
    expect(
      guard.canActivate(
        ctx(BothChannels, 'read', { authorization: 'Bearer x' }),
      ),
    ).toBe(true);
  });

  it('ADR-007-A7: a channel claimed by header, query or payload is ignored', () => {
    const forged = ctx(
      PortalOnly,
      'status',
      {
        authorization: 'Bearer x',
        'x-credential-channel': 'BFF_SESSION',
        'x-bp-channel': 'BFF_SESSION',
      },
      { channel: 'BFF_SESSION' },
      { credential_channel: 'BFF_SESSION' },
    );
    expect(() => guard.canActivate(forged)).toThrow(DomainException);
  });

  it('ADR-007-A7: a cookie-like name that is not the session cookie is not a session', () => {
    expect(
      presentedCredentials({
        headers: { cookie: 'x__Host-bp_session=1; other=2' },
      }),
    ).toEqual({ sessionCookiePresent: false, bearerPresent: false });
  });

  it('US-35.3: the anonymous login ceremony (no credential at all) passes', () => {
    expect(guard.canActivate(ctx(PortalOnly, 'status', {}))).toBe(true);
  });

  it("OPEN ADR-007: an uncatalogued operation keeps today's behaviour", () => {
    expect(
      guard.canActivate(
        ctx(Uncatalogued, 'legacy', { authorization: 'Bearer x' }),
      ),
    ).toBe(true);
  });

  it('logs the denial without token, cookie or payload', () => {
    expect(() =>
      guard.canActivate(
        ctx(PortalOnly, 'status', {
          authorization: 'Bearer secret-token-value',
        }),
      ),
    ).toThrow(DomainException);
    const line = String((warn.mock.calls[0] as unknown[])[0]);
    expect(line).toContain('credential_channel_not_admitted');
    expect(line).not.toContain('secret-token-value');
  });

  it('marks every BFF web-session route BFF_SESSION-only', () => {
    const {
      BffWebSessionController,
    } = require('../../auth/bff-web-session.controller');
    const { CREDENTIAL_CHANNELS_KEY } = jest.requireActual(
      './credential-channel.decorator',
    );
    expect(
      Reflect.getMetadata(CREDENTIAL_CHANNELS_KEY, BffWebSessionController),
    ).toEqual(['BFF_SESSION']);
  });
});
