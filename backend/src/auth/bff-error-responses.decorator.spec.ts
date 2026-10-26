import 'reflect-metadata';
import { DECORATORS } from '@nestjs/swagger';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { InvitationCeremonyController } from '../onboarding/invitation-ceremony.controller';
import { ReleaseDiscoveryController } from '../release-authority/release-discovery.controller';
import { BffCeremonyController } from './bff-ceremony.controller';
import { BffWebSessionController } from './bff-web-session.controller';

type Operation = {
  responses: Record<string, unknown>;
  security?: Record<string, string[]>[];
  'x-bff-auth-refusal-statuses'?: number[];
};
const document = JSON.parse(
  readFileSync(resolve(__dirname, '../../openapi.json'), 'utf8'),
) as {
  paths: Record<string, Record<string, Operation>>;
  components: { securitySchemes: Record<string, unknown> };
};

/** INV-SEC-030 / ADR-005 / R-LL2: preserve every refusal in its proper channel. */
function published(
  controller: { prototype: object },
  method: string,
  sessionBound: boolean,
  path: string,
  verb: string,
): string[] {
  const handler: unknown = Reflect.get(controller.prototype, method);
  const responses: unknown = Reflect.getMetadata(
    DECORATORS.API_RESPONSE,
    handler as object,
  );
  const extensions = Reflect.getMetadata(
    DECORATORS.API_EXTENSION,
    handler as object,
  ) as { 'x-bff-auth-refusal-statuses'?: number[] } | undefined;
  const security: unknown = Reflect.getMetadata(
    DECORATORS.API_SECURITY,
    handler as object,
  );
  const op = document.paths[`/api/v1/auth/web-session${path}`][verb];
  const codes = Object.keys(responses ?? {}).sort();
  const refusals = extensions?.['x-bff-auth-refusal-statuses'] ?? [];
  expect(Object.keys(op.responses).sort()).toEqual(codes);
  expect(op['x-bff-auth-refusal-statuses'] ?? []).toEqual(refusals);
  if (sessionBound) {
    expect(security).toEqual([{ 'bff-session': [] }]);
    expect(op.security).toEqual([{ 'bff-session': [] }]);
    expect(codes).toEqual(expect.arrayContaining(['401', '403']));
    expect(refusals).toEqual([]);
  } else {
    expect(security).toBeUndefined();
    expect(op.security ?? []).toEqual([]);
    expect(codes).not.toContain('401');
    expect(codes).not.toContain('403');
  }
  return [...new Set([...codes, ...refusals.map(String)])].sort();
}

describe('published refusal statuses', () => {
  it.each([
    ['login', ['200', '400', '401', '403', '429', '503']],
    ['current', ['200', '401', '403', '429', '503']],
    ['csrf', ['200', '401', '403', '429', '503']],
    ['refresh', ['200', '401', '403', '429', '503']],
    ['logout', ['204', '401', '403', '429', '503']],
  ])('web-session %s', (method, expected) => {
    expect(
      published(
        BffWebSessionController,
        method,
        ['current', 'csrf', 'refresh', 'logout'].includes(method),
        `/${method}`,
        ['current', 'csrf'].includes(method) ? 'get' : 'post',
      ),
    ).toEqual(expected);
  });

  it.each([
    ['requestRecovery', ['202', '400', '403', '429', '503']],
    ['completeRecovery', ['204', '400', '401', '403', '429', '503']],
    ['completeSetup', ['204', '400', '401', '403', '429', '503']],
    ['reauth', ['200', '400', '401', '403', '429', '503']],
    ['changePassword', ['200', '400', '401', '403', '429', '503']],
  ])('ceremony %s', (method, expected) => {
    const paths: Record<string, string> = {
      requestRecovery: '/recovery/request',
      completeRecovery: '/recovery/complete',
      completeSetup: '/setup/complete',
      reauth: '/reauth',
      changePassword: '/password/change',
    };
    expect(
      published(
        BffCeremonyController,
        method,
        ['reauth', 'changePassword'].includes(method),
        paths[method],
        'post',
      ),
    ).toEqual(expected);
  });

  it.each([
    ['preview', ['200', '400', '401', '403', '429', '503']],
    ['accept', ['204', '400', '401', '403', '409', '429', '503']],
  ])('invitation %s', (method, expected) => {
    expect(
      published(
        InvitationCeremonyController,
        method,
        false,
        `/invitation/${method}`,
        'post',
      ),
    ).toEqual(expected);
  });

  it('release discovery', () => {
    const handler: unknown = Reflect.get(
      ReleaseDiscoveryController.prototype,
      'discover',
    );
    const responses: unknown = Reflect.getMetadata(
      DECORATORS.API_RESPONSE,
      handler as object,
    );
    expect(Object.keys(responses ?? {}).sort()).toEqual([
      '200',
      '400',
      '401',
      '403',
      '429',
      '503',
    ]);
  });

  it('registers the opaque HttpOnly session credential as a cookie apiKey', () => {
    expect(document.components.securitySchemes['bff-session']).toEqual({
      type: 'apiKey',
      in: 'cookie',
      name: '__Host-bp_session',
      description: 'Opaque HttpOnly portal session cookie (ADR-005)',
    });
  });
});
