import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ServiceUnavailableException } from '@nestjs/common';
import { releaseAuthorityUnavailable } from '../../common/guards/release-admission.guard';
import { ErrorCode, ERROR_STATUS_MAP } from '../../common/errors/error-codes';
import {
  assertCredentialChannelManifest,
  CredentialChannelManifestError,
  decideCredentialChannel,
  deriveCredentialChannel,
  FIRST_SCHOOL_PORTAL_V1_CHANNEL_MANIFEST,
} from './credential-channel';
import {
  CredentialChannelGuard,
  CREDENTIAL_CHANNEL_OPERATION_KEY,
} from './credential-channel.guard';

jest.mock('../bff-request-intake.guard', () => {
  const validated = new WeakSet<object>();
  return {
    hasValidatedBffPrincipal: (req: object) => validated.has(req),
    __markBff: (req: object) => validated.add(req),
  };
});

const { __markBff } = require('../bff-request-intake.guard') as {
  __markBff: (req: object) => void;
};

const V1 = { 'attendance.mark': ['BFF_SESSION'] } as const;

function ctx(request: object, operation?: string): ExecutionContext {
  const handler = () => undefined;
  if (operation)
    Reflect.defineMetadata(
      CREDENTIAL_CHANNEL_OPERATION_KEY,
      operation,
      handler,
    );
  return {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('FR-004 credential_channel derivation and stage-two Bearer denial', () => {
  it('derives BFF_SESSION only from the validated cookie intake, never from headers or claims', () => {
    const bff = { user: { userId: 'u1' } };
    __markBff(bff);
    expect(deriveCredentialChannel(bff)).toBe('BFF_SESSION');
    const spoofed = {
      user: { userId: 'u1', credential_channel: 'BFF_SESSION' },
      headers: { 'x-credential-channel': 'BFF_SESSION' },
      query: { credential_channel: 'BFF_SESSION' },
    };
    expect(deriveCredentialChannel(spoofed)).toBe('BEARER');
    expect(deriveCredentialChannel({})).toBeNull();
  });

  it('denies a Bearer request to an enabled BFF_SESSION-only operation with the registered 503', () => {
    const guard = new CredentialChannelGuard(new Reflector(), V1);
    let thrown: unknown;
    try {
      guard.canActivate(ctx({ user: { userId: 'u1' } }, 'attendance.mark'));
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ServiceUnavailableException);
    expect((thrown as ServiceUnavailableException).getStatus()).toBe(503);
    expect((thrown as ServiceUnavailableException).getResponse()).toEqual(
      releaseAuthorityUnavailable().getResponse(),
    );
    expect(ERROR_STATUS_MAP[ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE]).toBe(503);
  });

  it('admits the BFF_SESSION channel for the same operation', () => {
    const guard = new CredentialChannelGuard(new Reflector(), V1);
    const request = { user: { userId: 'u1' } };
    __markBff(request);
    expect(guard.canActivate(ctx(request, 'attendance.mark'))).toBe(true);
  });

  it('leaves unlisted operations to stage one and the shipped V1 manifest enables nothing', () => {
    expect(Object.keys(FIRST_SCHOOL_PORTAL_V1_CHANNEL_MANIFEST)).toHaveLength(
      0,
    );
    const guard = new CredentialChannelGuard(new Reflector());
    expect(
      guard.canActivate(ctx({ user: { userId: 'u1' } }, 'attendance.mark')),
    ).toBe(true);
    expect(decideCredentialChannel(V1, 'grades.publish', 'BEARER')).toEqual({
      admitted: false,
      reason: 'NOT_ENABLED',
    });
  });

  it('refuses a manifest whose operations do not name channels', () => {
    expect(() => assertCredentialChannelManifest({ 'a.op': [] })).toThrow(
      CredentialChannelManifestError,
    );
    expect(() =>
      assertCredentialChannelManifest({ 'a.op': ['COOKIE' as never] }),
    ).toThrow(CredentialChannelManifestError);
    expect(() =>
      assertCredentialChannelManifest({ 'a.op': ['BEARER', 'BEARER'] }),
    ).toThrow(CredentialChannelManifestError);
    expect(
      () => new CredentialChannelGuard(new Reflector(), { 'a.op': [] }),
    ).toThrow(CredentialChannelManifestError);
  });

  it('an enabled operation without an authenticated channel is not admitted', () => {
    expect(decideCredentialChannel(V1, 'attendance.mark', null)).toEqual({
      admitted: false,
      reason: 'UNAUTHENTICATED',
    });
  });
});

describe('BP-BLUEPRINT-0122-001 FR-004 credential_channel is derived after authentication', () => {
  it('BP-BLUEPRINT-0122-001 FR-004: spoofed header/query/claim cannot yield BFF_SESSION and a Bearer request to an enabled operation gets the registered 503', () => {
    const bff = { user: { userId: 'u1' } };
    __markBff(bff);
    expect(deriveCredentialChannel(bff)).toBe('BFF_SESSION');
    const spoofed = {
      user: { userId: 'u2', credential_channel: 'BFF_SESSION' },
      headers: { 'x-credential-channel': 'BFF_SESSION' },
      query: { credential_channel: 'BFF_SESSION' },
      body: { credential_channel: 'BFF_SESSION' },
    };
    expect(deriveCredentialChannel(spoofed)).toBe('BEARER');
    const guard = new CredentialChannelGuard(new Reflector(), V1);
    let thrown: unknown;
    try {
      guard.canActivate(ctx(spoofed, 'attendance.mark'));
    } catch (error) {
      thrown = error;
    }
    expect((thrown as ServiceUnavailableException).getStatus()).toBe(503);
    expect((thrown as ServiceUnavailableException).getResponse()).toEqual(
      releaseAuthorityUnavailable().getResponse(),
    );
    expect(
      decideCredentialChannel(V1, 'attendance.mark', 'BEARER'),
    ).toMatchObject({ admitted: false });
    expect(
      decideCredentialChannel(V1, 'attendance.mark', 'BFF_SESSION'),
    ).toMatchObject({ admitted: true });
  });
});
