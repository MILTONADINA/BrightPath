/**
 * INV-SEC-030: the portal and the backend agree on the ceremony contract. The
 * portal's routes, request bodies, token shapes, response fields and error
 * codes are checked against the published OpenAPI document and the backend's
 * own error-code source, so a rename on one side cannot silently break the
 * other (the two are separate lanes of work).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  CEREMONY_ERROR_CODES,
  CEREMONY_ROUTES,
  createCeremonyApi,
} from '@/lib/auth/web-session/ceremonies';
import { CEREMONY_TOKEN_SHAPES } from '@/lib/auth/web-session/ceremony-link';
import { WEB_SESSION_REFUSED_CODE } from '@/lib/auth/web-session/refused';

const REPO = resolve(__dirname, '../../../../../../..');
const openapi = JSON.parse(readFileSync(resolve(REPO, 'backend/openapi.json'), 'utf8')) as {
  paths: Record<
    string,
    Record<
      string,
      {
        requestBody?: { content: Record<string, { schema: { $ref: string } }> };
        'x-ceremony-error-codes'?: string[];
      }
    >
  >;
  components: { schemas: Record<string, { properties?: Record<string, { pattern?: string }>; required?: string[] }> };
};
const schemaOf = (ref: string) => openapi.components.schemas[ref.replace('#/components/schemas/', '')];

/** What the portal actually sends for each operation (recorded, not re-declared here). */
async function sentBodies() {
  const seen: Record<string, Record<string, unknown>> = {};
  const fetcher = vi.fn(async (url: string, init: RequestInit) => {
    seen[url.replace('/api/v1/auth/web-session/', '')] = JSON.parse(String(init.body)) as Record<string, unknown>;
    return new Response(null, { status: 204 });
  });
  const api = createCeremonyApi(fetcher);
  const csrf = 'C'.repeat(43);
  await api.requestRecovery('a@b.example');
  await api.completeRecovery('t', 'p');
  await api.completeSetup('t', 'p');
  await api.previewInvitation('t');
  await api.acceptInvitation('t', 'p');
  await api.reauth(csrf, 'p');
  await api.changePassword(csrf, 'c', 'n');
  return seen;
}

describe('portal and backend agree on the ceremony routes and bodies', () => {
  it('publishes every route the portal calls, as POST', () => {
    for (const route of Object.values(CEREMONY_ROUTES)) {
      expect(Object.keys(openapi.paths[`/api/v1/auth/web-session/${route}`] ?? {}), route).toEqual(['post']);
    }
  });

  it('sends exactly the fields the published request schema requires', async () => {
    const bodies = await sentBodies();
    expect(Object.keys(bodies).sort()).toEqual(Object.values(CEREMONY_ROUTES).sort());
    for (const route of Object.values(CEREMONY_ROUTES)) {
      const operation = openapi.paths[`/api/v1/auth/web-session/${route}`].post;
      const schema = schemaOf(operation.requestBody!.content['application/json'].schema.$ref);
      expect(Object.keys(bodies[route]).sort(), route).toEqual([...(schema.required ?? [])].sort());
      for (const key of Object.keys(bodies[route])) expect(schema.properties, `${route}.${key}`).toHaveProperty(key);
    }
  });

  it('accepts exactly the token shapes the backend validates', () => {
    const credential = schemaOf('#/components/schemas/BffCredentialRedemptionDto').properties!.token.pattern;
    const invitation = schemaOf('#/components/schemas/BffInvitationAcceptDto').properties!.token.pattern;
    expect(CEREMONY_TOKEN_SHAPES.credential.source).toBe(credential);
    expect(CEREMONY_TOKEN_SHAPES.invitation.source).toBe(invitation);
    expect(schemaOf('#/components/schemas/BffInvitationPreviewDto').properties!.token.pattern).toBe(invitation);
  });

  it('reads the response fields the backend publishes', () => {
    const change = schemaOf('#/components/schemas/BffPasswordChangeResponseDto');
    expect(Object.keys(change.properties ?? {}).sort()).toEqual(['passwordChanged', 'session']);
    const reauth = schemaOf('#/components/schemas/BffReauthResponseDto');
    expect(Object.keys(reauth.properties ?? {}).sort()).toEqual(['reauthenticatedAt', 'validForSeconds']);
    const preview = schemaOf('#/components/schemas/InvitationPreviewResponseDto');
    expect(Object.keys(preview.properties ?? {}).sort()).toEqual(
      ['display_name', 'email', 'expires_at', 'role', 'status', 'username'].sort(),
    );
  });
});

describe('portal and backend agree on the error codes', () => {
  // The backend publishes the codes each ceremony route can answer in the
  // OpenAPI document (x-ceremony-error-codes), derived from the very constants
  // its exceptions use, so this compares published contract to portal mapping.
  const published = new Set(
    Object.values(openapi.paths)
      .flatMap((operations) => Object.values(operations))
      .flatMap((operation) => operation['x-ceremony-error-codes'] ?? []),
  );
  const refusal = 'WEB_SESSION_CEREMONY_UNAVAILABLE';

  it('finds the published codes it is meant to compare', () => {
    expect(published.size).toBeGreaterThanOrEqual(8);
  });

  it('maps every ceremony code the backend publishes', () => {
    for (const code of published) expect(CEREMONY_ERROR_CODES, code).toHaveProperty(code);
  });

  it('maps nothing the backend does not publish, apart from the intake refusal', () => {
    expect(Object.keys(CEREMONY_ERROR_CODES).sort()).toEqual([...published, refusal].sort());
    expect(CEREMONY_ERROR_CODES[refusal]).toBe('unsupported');
  });

  it('pins the intake refusal literal the backend tests also pin', () => {
    // backend/src/auth/web-session-refused.registry.ts exports WEB_SESSION_REFUSED_CODE and its
    // HTTP and real-PostgreSQL specs assert this same literal on the wire.
    expect(WEB_SESSION_REFUSED_CODE).toBe(refusal);
  });
});
