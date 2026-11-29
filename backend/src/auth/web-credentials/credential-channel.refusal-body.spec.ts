import { Logger, ServiceUnavailableException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { releaseAuthorityUnavailable } from '../../common/guards/release-admission.guard';
import { BffWebSessionController } from '../bff-web-session.controller';
import { CredentialChannelGuard } from './credential-channel.guard';

/**
 * ADR-007 §7 (pre-principal passage) and AC-006: every refusal of an operation
 * the release does not serve is the one registered 503. A second 503 body is an
 * oracle: a caller could tell which of two gates refused.
 */
const ENABLED = 'backend:POST /api/v1/attendance/mark';

function bearerContext(): ExecutionContext {
  const req = {
    method: 'POST',
    baseUrl: '',
    route: { path: '/api/v1/attendance/mark' },
    headers: { authorization: 'Bearer signed.valid.token' },
  };
  return new ExecutionContextHost([req], class {}, () => undefined);
}

describe('the stage-two channel refusal is the registered refusal', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  it('answers byte-identically to releaseAuthorityUnavailable()', () => {
    const guard = new CredentialChannelGuard(new Reflector(), {
      [ENABLED]: ['BFF_SESSION'],
    });
    let thrown: unknown;
    try {
      guard.canActivate(bearerContext());
    } catch (error) {
      thrown = error;
    }
    const registered = releaseAuthorityUnavailable();
    expect(thrown).toBeInstanceOf(ServiceUnavailableException);
    const refusal = thrown as ServiceUnavailableException;
    expect(refusal.getStatus()).toBe(registered.getStatus());
    expect(JSON.stringify(refusal.getResponse())).toBe(
      JSON.stringify(registered.getResponse()),
    );
  });
});

describe('the BFF session controller documents the 503 on status, refresh and logout', () => {
  const proto = BffWebSessionController.prototype;
  it.each(['status', 'refresh', 'logout'] as const)(
    '%s declares 503',
    (name) => {
      const responses: unknown = Reflect.getMetadata(
        'swagger/apiResponse',
        proto[name],
      );
      expect(Object.keys(Object(responses))).toContain('503');
    },
  );
});
