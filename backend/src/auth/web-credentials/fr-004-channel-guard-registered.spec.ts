import { readFileSync } from 'fs';
import { join } from 'path';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  catalogueOperationIdFor,
  FIRST_SCHOOL_PORTAL_V1_CHANNEL_MANIFEST,
  stampCredentialChannel,
} from './credential-channel';
import { CredentialChannelGuard } from './credential-channel.guard';

jest.mock('../bff-request-intake.guard', () => {
  const validated = new WeakSet<object>();
  return {
    hasValidatedBffPrincipal: (req: object) => validated.has(req),
    __markBff: (req: object) => validated.add(req),
  };
});
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { __markBff } = require('../bff-request-intake.guard') as {
  __markBff: (req: object) => void;
};

function ctx(request: object): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

/** Ordered APP_GUARD class names as registered in AppModule.providers. */
function appGuardOrder(): string[] {
  const source = readFileSync(join(__dirname, '..', '..', 'app.module.ts'), 'utf8');
  const pattern = /provide:\s*APP_GUARD,\s*useClass:\s*(\w+)/g;
  return Array.from(source.matchAll(pattern), (m) => m[1]);
}

describe('FR-004 credential-channel guard is registered after the authentication stage', () => {
  it('is a global APP_GUARD directly after BffIntakeGate and before every policy guard', () => {
    const order = appGuardOrder();
    const channel = order.indexOf('CredentialChannelGuard');
    expect(channel).toBeGreaterThan(-1);
    expect(order.indexOf('ReleaseAdmissionGuard')).toBeLessThan(channel);
    expect(order.indexOf('BffIntakeGate')).toBe(channel - 1);
    for (const later of [
      'AppThrottlerGuard',
      'SubscriptionGuard',
      'MustChangePasswordGuard',
      'MfaPolicyGuard',
    ]) {
      expect(order.indexOf(later)).toBeGreaterThan(channel);
    }
  });

  it('the shipped V1 manifest enables nothing, so the global guard admits every route to stage one', () => {
    expect(Object.keys(FIRST_SCHOOL_PORTAL_V1_CHANNEL_MANIFEST)).toEqual([]);
    const guard = new CredentialChannelGuard(new Reflector());
    const bearer = {
      user: { userId: 'u1' },
      method: 'POST',
      baseUrl: '',
      route: { path: '/api/v1/attendance/mark' },
    };
    expect(guard.canActivate(ctx(bearer))).toBe(true);
    expect(guard.canActivate(ctx({}))).toBe(true);
  });

  it('keys operations by the matched route template, never the raw URL', () => {
    expect(
      catalogueOperationIdFor({
        method: 'delete',
        baseUrl: '',
        route: { path: '/api/v1/academic/courses/:id' },
      }),
    ).toBe('backend:DELETE /api/v1/academic/courses/:id');
    expect(catalogueOperationIdFor({ method: 'GET' })).toBeNull();
  });

  it('the stamped channel comes from the authentication layer and cannot be forged by the request', () => {
    const spoofed = {
      user: { userId: 'u1', credential_channel: 'BFF_SESSION' },
      headers: { 'x-credential-channel': 'BFF_SESSION' },
      credential_channel: 'BFF_SESSION',
    };
    expect(stampCredentialChannel(spoofed)).toBe('BEARER');
    expect((spoofed as { credential_channel: unknown }).credential_channel).toBe(
      'BEARER',
    );
    expect(Object.keys(spoofed)).not.toContain('credential_channel');
    const bff = { user: { userId: 'u1' } };
    __markBff(bff);
    expect(stampCredentialChannel(bff)).toBe('BFF_SESSION');
  });
});
