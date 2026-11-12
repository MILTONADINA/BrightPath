import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Operation = {
  security?: unknown[];
  responses?: Record<string, unknown>;
};

type Document = {
  paths: Record<string, Record<string, unknown>>;
  components?: { securitySchemes?: Record<string, unknown> };
};

const METHODS = ['delete', 'get', 'head', 'options', 'patch', 'post', 'put'];

const document = JSON.parse(
  readFileSync(resolve(__dirname, '../openapi.json'), 'utf8'),
) as Document;

function operation(path: string, method: string): Operation {
  return document.paths[path][method] as Operation;
}

/**
 * Anonymous credential intake that can still answer 401/403 by design, so the
 * contract must say so. POST web-session/login has no prior session (no security
 * requirement) but rejects bad credentials with 401 (bff-provider-exchange.helper)
 * and refuses a cross-origin or malformed intake with 403 (bff-http-policy.helper).
 * Hiding those codes would make the published contract false. Exact entries only.
 */
const ANONYMOUS_CREDENTIAL_INTAKE = [
  'POST /api/v1/auth/web-session/login -> 401,403',
  // ADR-005 / feature 05: the recovery, first-setup and provider ceremonies are
  // anonymous by construction (the caller has no session yet). The BFF origin
  // and CSRF policy refuses a cross-origin or malformed intake with 403, and
  // the provider ceremony refuses a failed provider exchange with 401.
  'POST /api/v1/auth/web-session/recovery/start -> 403',
  'POST /api/v1/auth/web-session/recovery/complete -> 403',
  'POST /api/v1/auth/web-session/setup/complete -> 403',
  'POST /api/v1/auth/web-session/provider/start -> 401,403',
  'POST /api/v1/auth/web-session/provider/callback -> 401,403',
  // Feature 26 / 69: signed provider callbacks carry no user session; an
  // unverifiable signature (or an unknown/disabled reference, answered the
  // same way) is refused with 401 before any read.
  'POST /api/v1/integrations/callbacks/{providerOperation} -> 401',
  'POST /api/v1/integrations/video/webhooks/{accountRef} -> 401',
];

describe('OpenAPI: operations without a security requirement', () => {
  it('document neither 401 nor 403', () => {
    const offenders: string[] = [];
    for (const [path, item] of Object.entries(document.paths)) {
      for (const method of METHODS) {
        const op = item[method] as Operation | undefined;
        if (!op || op.security?.length) continue;
        const codes = Object.keys(op.responses ?? {}).filter(
          (code) => code === '401' || code === '403',
        );
        if (codes.length) {
          offenders.push(
            `${method.toUpperCase()} ${path} -> ${codes.join(',')}`,
          );
        }
      }
    }
    expect(
      offenders.filter((entry) => !ANONYMOUS_CREDENTIAL_INTAKE.includes(entry)),
    ).toEqual([]);
    // The exception must stay exact and in use: it cannot hide a new offender.
    expect(offenders).toEqual(
      expect.arrayContaining(ANONYMOUS_CREDENTIAL_INTAKE),
    );
  });

  it('GET /onboarding/invitation/{token} is public and documents neither', () => {
    const op = operation('/api/v1/onboarding/invitation/{token}', 'get');
    expect(op.security?.length ?? 0).toBe(0);
    expect(op.responses).not.toHaveProperty('401');
    expect(op.responses).not.toHaveProperty('403');
  });

  it('authenticated onboarding invitation handlers still document 401 and 403', () => {
    for (const [path, method] of [
      ['/api/v1/onboarding/invitations', 'post'],
      ['/api/v1/onboarding/invitation/accept', 'post'],
    ]) {
      const op = operation(path, method);
      expect(op.security?.length).toBeGreaterThan(0);
      expect(op.responses).toHaveProperty('401');
      expect(op.responses).toHaveProperty('403');
    }
  });

  // ADR-005: web-session routes that need the BFF session cookie declare its
  // scheme (they are @Public only to skip the bearer guard). Login is anonymous
  // and declares no security; its 401/403 are the named ANONYMOUS_CREDENTIAL_INTAKE exception.
  it('declares the BFF session cookie where a session is required and login stays anonymous', () => {
    expect(document.components?.securitySchemes?.['bff-session']).toEqual({
      type: 'apiKey',
      in: 'cookie',
      name: '__Host-bp_session',
      description: expect.any(String),
    });
    for (const [method, path] of [
      ['get', '/api/v1/auth/web-session/status'],
      ['post', '/api/v1/auth/web-session/refresh'],
      ['post', '/api/v1/auth/web-session/logout'],
    ] as const) {
      expect(operation(path, method).security).toEqual([{ 'bff-session': [] }]);
    }
    expect(
      operation('/api/v1/auth/web-session/login', 'post').security ?? [],
    ).toEqual([]);
  });
});
