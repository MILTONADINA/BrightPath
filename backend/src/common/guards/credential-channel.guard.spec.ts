/**
 * Feature 35 FR-010 / US-35.3 (BP-BLUEPRINT-0008-AC-001): a Bearer request to
 * an operation whose catalogue entry names only BFF_SESSION, or a request with
 * cookie plus Bearer, is rejected before any business effect; the channel is
 * never read from a header, query, claim or payload (ADR-007-A7). ADR-007
 * RELEASE-AUTH-AC-006: the Bearer-alone refusal is the registered 503; the
 * cookie-plus-Bearer refusal stays the 403 "rejected as ambiguous".
 * Written by the feature-35 coder; not yet run (owner order 2026-11-10).
 */
import { HttpException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  CredentialChannelGuard,
  presentedCredentials,
} from './credential-channel.guard';
import { CredentialChannels } from './credential-channel.decorator';
import { releaseAuthorityUnavailable } from './release-admission.guard';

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
class NativeOnly {
  @CredentialChannels('BEARER')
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

  it('ADR-007 AC-006: a Bearer alone on a BFF_SESSION-only operation gets the registered 503 before the handler', () => {
    // A guard that throws stops Nest before the route handler is invoked.
    let thrown: unknown;
    try {
      guard.canActivate(
        ctx(PortalOnly, 'status', { authorization: 'Bearer valid.jwt.token' }),
      );
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(HttpException);
    expect(thrown).not.toBeInstanceOf(DomainException);
    expect((thrown as HttpException).getStatus()).toBe(503);
    // Byte for byte the release-authority gate's refusal (no oracle).
    expect((thrown as HttpException).getResponse()).toEqual(
      releaseAuthorityUnavailable().getResponse(),
    );
  });

  it('ADR-007 AC-006: an unverified Bearer alone gets the same 503 as a verified-looking one', () => {
    const answer = (authorization: string): unknown => {
      try {
        guard.canActivate(ctx(PortalOnly, 'status', { authorization }));
      } catch (e) {
        return (e as HttpException).getResponse();
      }
      return 'admitted';
    };
    expect(answer('Bearer not-a-token')).toEqual(answer('Bearer a.b.c'));
    expect(answer('Basic Zm9vOmJhcg==')).toEqual(
      releaseAuthorityUnavailable().getResponse(),
    );
  });

  it('keeps 403 CHANNEL_NOT_ADMITTED for a portal cookie on an operation that does not name BFF_SESSION', () => {
    let thrown: unknown;
    try {
      guard.canActivate(ctx(NativeOnly, 'read', { cookie: COOKIE }));
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    expect((thrown as DomainException).code).toBe(
      ErrorCode.AUTH_CREDENTIAL_CHANNEL_NOT_ADMITTED,
    );
    expect((thrown as DomainException).getStatus()).toBe(403);
  });

  it('keeps 403 CHANNEL_NOT_ADMITTED when intake verified a cookie principal on a Bearer-only operation', () => {
    (hasValidatedBffPrincipal as jest.Mock).mockReturnValue(true);
    let thrown: unknown;
    try {
      guard.canActivate(ctx(NativeOnly, 'read', { cookie: COOKIE }));
    } catch (e) {
      thrown = e;
    }
    expect((thrown as DomainException).code).toBe(
      ErrorCode.AUTH_CREDENTIAL_CHANNEL_NOT_ADMITTED,
    );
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
    expect((thrown as DomainException).getStatus()).toBe(403);
  });

  it('ADR-005: cookie plus Bearer on a BFF_SESSION-only operation stays 403 MIXED, not the 503', () => {
    let thrown: unknown;
    try {
      guard.canActivate(
        ctx(PortalOnly, 'status', {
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
    expect((thrown as DomainException).getStatus()).toBe(403);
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
    expect(() => guard.canActivate(forged)).toThrow(HttpException);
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
    ).toThrow(HttpException);
    const line = String((warn.mock.calls[0] as unknown[])[0]);
    expect(line).toContain('bearer_on_portal_only');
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
