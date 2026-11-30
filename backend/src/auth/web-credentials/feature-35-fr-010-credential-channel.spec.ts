// Feature 35 BP-BLUEPRINT-0008-001 FR-010 through the real runtime guard:
// a Bearer request to an operation whose catalogue entry names only
// BFF_SESSION is rejected before any handler (business effect) runs.
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ServiceUnavailableException } from '@nestjs/common';
import { releaseAuthorityUnavailable } from '../../common/guards/release-admission.guard';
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

const MANIFEST = {
  'students.list': ['BFF_SESSION'],
  'timetable.read': ['BFF_SESSION', 'BEARER'],
} as const;

function ctx(request: object, operation: string): ExecutionContext {
  const handler = () => undefined;
  Reflect.defineMetadata(CREDENTIAL_CHANNEL_OPERATION_KEY, operation, handler);
  return {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('BP-BLUEPRINT-0008-001 FR-010 credential channel guard', () => {
  it('BP-BLUEPRINT-0008-001 FR-010: a Bearer request to a BFF_SESSION-only operation is rejected with 503 before any effect, while the BFF session and a dual-channel Bearer are admitted', () => {
    const guard = new CredentialChannelGuard(new Reflector(), MANIFEST);

    // Native Bearer principal (not established by the BFF intake).
    const bearer = { user: { userId: 'u1' } };
    let thrown: unknown;
    try {
      guard.canActivate(ctx(bearer, 'students.list'));
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(ServiceUnavailableException);
    expect((thrown as ServiceUnavailableException).getStatus()).toBe(503);
    expect((thrown as ServiceUnavailableException).getResponse()).toEqual(
      releaseAuthorityUnavailable().getResponse(),
    );

    // A spoofed channel header/claim cannot turn a Bearer into BFF_SESSION.
    const spoof = {
      user: { userId: 'u1', credential_channel: 'BFF_SESSION' },
      headers: { 'x-credential-channel': 'BFF_SESSION' },
    };
    expect(() => guard.canActivate(ctx(spoof, 'students.list'))).toThrow(
      ServiceUnavailableException,
    );

    // The validated cookie session is admitted.
    const bff = { user: { userId: 'u1' } };
    __markBff(bff);
    expect(guard.canActivate(ctx(bff, 'students.list'))).toBe(true);

    // An operation that catalogues BEARER admits the Bearer request.
    expect(guard.canActivate(ctx(bearer, 'timetable.read'))).toBe(true);
  });
});
