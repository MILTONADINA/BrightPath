// Feature 35 rows US-35.3, FR-009, FR-010 (surface credential paths).
// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import {
  type ClientRequestTarget,
  type CredentialChannel,
  type OperationChannelCatalogue,
  type VerifiedCredentials,
  classifyClientRequest,
  deriveCredentialChannel,
  evaluateOperationChannel,
  scanPortalSourceForProviderClients,
} from './surface-credential-paths.helper';

// Test catalogue: FIRST_SCHOOL_PORTAL_V1 has no BEARER operation (spec US-35.3).
const CATALOGUE: OperationChannelCatalogue = new Map<
  string,
  readonly CredentialChannel[]
>([
  ['students.list', ['BFF_SESSION']],
  ['attendance.mark', ['BEARER']],
  ['timetable.read', ['BFF_SESSION', 'BEARER']],
]);

const COOKIE: VerifiedCredentials = {
  sessionCookiePresent: true,
  sessionCookieVerified: true,
  bearerPresent: false,
  bearerVerified: false,
};
const BEARER: VerifiedCredentials = {
  sessionCookiePresent: false,
  sessionCookieVerified: false,
  bearerPresent: true,
  bearerVerified: true,
};
const MIXED: VerifiedCredentials = {
  sessionCookiePresent: true,
  sessionCookieVerified: true,
  bearerPresent: true,
  bearerVerified: true,
};

const PORTAL = 'https://portal.example.test';
const PROVIDER = 'abc.supabase.co';
const target = (
  surface: ClientRequestTarget['surface'],
  url: string,
): ClientRequestTarget => ({
  surface,
  url,
  declaredOrigins: [PORTAL],
  providerHosts: [PROVIDER],
  backendOrigin: 'https://api.example.test',
});

describe('BPA-SURFACE-CONTRACTS D3', () => {
  it('BP-BLUEPRINT-0008-AC-001: same-origin /api for browsers, native Bearer for Flutter, mixed credentials rejected', () => {
    expect(
      evaluateOperationChannel('students.list', COOKIE, CATALOGUE),
    ).toMatchObject({ admitted: true, channel: 'BFF_SESSION' });
    expect(
      classifyClientRequest(target('portal', '/api/v1/students')).allowed,
    ).toBe(true);
    expect(
      evaluateOperationChannel('attendance.mark', BEARER, CATALOGUE),
    ).toMatchObject({ admitted: true, channel: 'BEARER' });
    expect(
      classifyClientRequest(
        target('native', 'https://api.example.test/api/v1/attendance'),
      ).allowed,
    ).toBe(true);

    expect(
      classifyClientRequest(
        target('portal', `https://${PROVIDER}/rest/v1/students?select=*`),
      ).findings[0],
    ).toEqual({
      reason: 'provider_business_call_forbidden',
      subject: 'portal:database',
    });
    expect(
      evaluateOperationChannel('timetable.read', MIXED, CATALOGUE).findings[0]
        .reason,
    ).toBe('credential_mixed');
    expect(
      evaluateOperationChannel('students.list', BEARER, CATALOGUE).findings[0],
    ).toEqual({
      reason: 'credential_channel_not_admitted',
      subject: 'students.list:BEARER',
    });
  });
});

describe('FR-009 browsers use same-origin /api; no provider business APIs', () => {
  it('refuses every provider business path for every surface', () => {
    const cases: [string, string][] = [
      ['/rest/v1/rpc/do_thing', 'rpc'],
      ['/functions/v1/pay', 'edge-function'],
      ['/realtime/v1/websocket', 'realtime'],
      ['/storage/v1/object/public/a.png', 'storage'],
    ];
    for (const [path, label] of cases) {
      for (const s of ['portal', 'pwa', 'native'] as const) {
        expect(
          classifyClientRequest(target(s, `https://${PROVIDER}${path}`))
            .findings[0].subject,
        ).toBe(`${s}:${label}`);
      }
    }
  });

  it('allows provider Auth only for native, and a signed upload capability as byte transfer', () => {
    expect(
      classifyClientRequest(
        target('native', `https://${PROVIDER}/auth/v1/token`),
      ).allowed,
    ).toBe(true);
    expect(
      classifyClientRequest(
        target('portal', `https://${PROVIDER}/auth/v1/token`),
      ).allowed,
    ).toBe(false);
    expect(
      classifyClientRequest(
        target(
          'portal',
          `https://${PROVIDER}/storage/v1/object/upload/sign/b/k?token=t`,
        ),
      ).allowed,
    ).toBe(true);
  });

  it('refuses cross-origin and preview-origin browser calls and non-/api paths', () => {
    expect(
      classifyClientRequest(
        target('portal', 'https://bright-path-git-x.vercel.app/api/v1/a'),
      ).allowed,
    ).toBe(false);
    expect(classifyClientRequest(target('pwa', '/internal/x')).allowed).toBe(
      false,
    );
    expect(
      classifyClientRequest(target('native', 'https://evil.example/api'))
        .allowed,
    ).toBe(false);
  });

  it('scans portal source for direct provider clients', () => {
    const src = `import { createClient } from '@supabase/supabase-js';\nconst s = createClient(u, k);\nawait supabase.from('students').select();`;
    expect(
      scanPortalSourceForProviderClients('p.ts', src).map((f) => f.subject),
    ).toEqual([
      'p.ts:supabase-js-import',
      'p.ts:create-client',
      'p.ts:database',
    ]);
    expect(
      scanPortalSourceForProviderClients(
        'q.ts',
        "await backendApi.get('/students')",
      ),
    ).toEqual([]);
  });

  it('flags value imports, re-exports and dynamic imports of supabase-js but not a type-only import', () => {
    const flagged = (src: string) =>
      scanPortalSourceForProviderClients('t.ts', src).map((f) => f.subject);
    expect(
      flagged(`import type { Session, User } from '@supabase/supabase-js';`),
    ).toEqual([]);
    expect(
      flagged(`import type {\n  User,\n} from "@supabase/supabase-js";`),
    ).toEqual([]);
    for (const src of [
      `import { SupabaseClient } from '@supabase/supabase-js';`,
      `import {\n  type User,\n  SupabaseClient,\n} from '@supabase/supabase-js';`,
      `export { createClient } from '@supabase/supabase-js';`,
      `const m = await import('@supabase/supabase-js');`,
    ])
      expect(flagged(src)).toContain('t.ts:supabase-js-import');
  });
});

describe('FR-010 mixed credentials and BFF_SESSION-only Bearer are rejected before effect', () => {
  it('derives the channel only from verified credentials and denies uncatalogued operations', () => {
    expect(deriveCredentialChannel(MIXED)).toEqual({
      ok: false,
      finding: { reason: 'credential_mixed', subject: 'cookie+bearer' },
    });
    expect(
      deriveCredentialChannel({ ...BEARER, bearerVerified: false }).ok,
    ).toBe(false);
    expect(
      deriveCredentialChannel({
        ...COOKIE,
        sessionCookieVerified: false,
        bearerPresent: false,
      }).ok,
    ).toBe(false);
    // Unverified bearer material still counts as mixing.
    expect(deriveCredentialChannel({ ...COOKIE, bearerPresent: true }).ok).toBe(
      false,
    );
    expect(
      evaluateOperationChannel('unknown.op', COOKIE, CATALOGUE).findings[0]
        .reason,
    ).toBe('operation_not_catalogued');
    expect(
      evaluateOperationChannel('attendance.mark', COOKIE, CATALOGUE).admitted,
    ).toBe(false);
  });
});

describe('US-35.3 every surface reaches one backend through its approved credential path', () => {
  it('cookie+Bearer and a browser provider data call are rejected; a clean same-origin request succeeds', () => {
    expect(
      evaluateOperationChannel('students.list', MIXED, CATALOGUE).admitted,
    ).toBe(false);
    expect(
      classifyClientRequest(
        target('portal', `https://${PROVIDER}/rest/v1/attendance`),
      ).allowed,
    ).toBe(false);
    expect(
      classifyClientRequest(target('portal', `${PORTAL}/api/v1/students`))
        .allowed,
    ).toBe(true);
    expect(
      evaluateOperationChannel('students.list', COOKIE, CATALOGUE).admitted,
    ).toBe(true);
  });
});
