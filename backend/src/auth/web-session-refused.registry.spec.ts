import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  WEB_SESSION_REFUSED_ROUTES,
  webSessionRefusal,
} from './web-session-refused.registry';

interface OpenApi {
  paths: Record<string, Record<string, unknown>>;
}
const openapi = JSON.parse(
  readFileSync(resolve(__dirname, '../../openapi.json'), 'utf8'),
) as OpenApi;
/** `/api/v1/auth/impersonation/{sessionId}/end` -> `auth/impersonation/:sessionId/end`. */
const express = (path: string) =>
  path.replace(/^\/api\/v1\//, '').replace(/\{([A-Za-z0-9_]+)\}/g, ':$1');
const published = new Map<string, string>();
for (const [path, operations] of Object.entries(openapi.paths))
  for (const method of Object.keys(operations))
    published.set(`${method.toUpperCase()} ${express(path)}`, path);

describe('INV-SEC-030 routes a cookie principal must not reach', () => {
  it('names only real, published routes, so a rename cannot lift a refusal silently', () => {
    expect(WEB_SESSION_REFUSED_ROUTES.length).toBeGreaterThanOrEqual(14);
    for (const entry of WEB_SESSION_REFUSED_ROUTES)
      expect(published.has(`${entry.method} ${entry.path}`)).toBe(true);
    const keys = WEB_SESSION_REFUSED_ROUTES.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(Object.isFrozen(WEB_SESSION_REFUSED_ROUTES)).toBe(true);
    for (const entry of WEB_SESSION_REFUSED_ROUTES)
      expect(Object.isFrozen(entry)).toBe(true);
  });

  it('refuses every credential-planting family and no verification route', () => {
    const refused = (method: string, path: string) =>
      webSessionRefusal(method, `/api/v1/${path}`)?.reason;
    expect(refused('POST', 'users/me/password-changed')).toBe(
      'superseded_password_change',
    );
    expect(refused('POST', 'auth/impersonation/start')).toBe('impersonation');
    expect(refused('POST', 'auth/passkeys/registration/verify')).toBe(
      'passkey_registration',
    );
    for (const path of [
      'security/2fa/enable',
      'security/2fa/disable',
      'security/2fa/regenerate-backup-codes',
      'security/mfa/:userId/enable',
      'security/mfa/:userId/disable',
      'security/mfa/:userId/backup-codes/regenerate',
      'security/mfa/methods/:mfaId/verify',
    ])
      expect(refused('POST', path)).toBe('mfa_enrolment');
    expect(refused('DELETE', 'security/mfa/methods/:mfaId')).toBe(
      'mfa_enrolment',
    );
    // Verifying an already-enrolled factor is not an enrolment change.
    for (const path of [
      'security/2fa/status',
      'security/2fa/verify',
      'security/mfa/:userId/verify',
      'security/mfa/:userId/status',
      'security/mfa/:userId/backup-codes/validate',
      'auth/passkeys/authentication/options',
      'auth/passkeys/authentication/verify',
      'auth/web-session/password/change',
      'auth/web-session/reauth',
    ]) {
      expect(refused('POST', path)).toBeUndefined();
      expect(refused('GET', path)).toBeUndefined();
    }
  });

  it('matches by method, tolerates a global prefix and slashes, and refuses nothing odd', () => {
    expect(
      webSessionRefusal('post', 'users/me/password-changed'),
    ).toBeDefined();
    expect(
      webSessionRefusal('POST', '/users/me/password-changed/'),
    ).toBeDefined();
    expect(
      webSessionRefusal('POST', '/v2/api/users/me/password-changed'),
    ).toBeDefined();
    expect(
      webSessionRefusal('GET', '/api/v1/users/me/password-changed'),
    ).toBeUndefined();
    expect(
      webSessionRefusal('DELETE', '/api/v1/security/2fa/enable'),
    ).toBeUndefined();
    // A different route that merely ends similarly is not a match.
    expect(
      webSessionRefusal('POST', '/api/v1/users/me/password-changed-x'),
    ).toBeUndefined();
    expect(
      webSessionRefusal('POST', '/api/v1/xusers/me/password-changed'),
    ).toBeUndefined();
    for (const odd of [undefined, null, 7, {}, ''])
      expect(webSessionRefusal('POST', odd)).toBeUndefined();
  });
});
