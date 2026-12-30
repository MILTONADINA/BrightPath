/**
 * Feature 73 (BPB-PROVIDER-CUSTODY) row proofs FR-001..FR-015.
 *
 * Every case title carries the requirement id AND the row id. Each drives the
 * REAL ProviderCustodyOAuthService, ProviderDecisionsService, FilesService,
 * FileLifecycleService, guard, controller metadata and policy helpers; only
 * Prisma, Supabase storage and the provider adapter are in-memory doubles.
 */
import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import { join, resolve } from 'path';
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from './errors/error-codes';
import {
  ENABLED_MATRIX_EVIDENCE,
  PROVIDER_EVIDENCE_KINDS,
  ProviderOperationRequest,
  decideProviderOperation,
  advertisedOperations,
  deriveOperationStatus,
  matrixGaps,
} from './graph-provider-custody-policy-helper';
import { ProviderCustodyOAuthService } from '../integrations/provider-custody-oauth.service';
import { ProviderDecisionsService } from '../integrations/provider-decisions.service';
import type {
  ProviderOAuthAdapter,
  ProviderTokenSet,
} from '../integrations/provider-custody.helper';
import {
  ACCEPTED_BROWSER_SDK_EXCEPTIONS,
  OAUTH_START_TTL_MS,
  browserSdkExceptionAdmits,
  buildStartRecord,
  ceremonyHash,
  containsProviderSecret,
  generateCeremonySecrets,
  verifyCallback,
} from '../integrations/provider-custody-oauth-policy.helper';
import {
  PROVIDER_CUSTODY_FLAGS,
  PROVIDER_CUSTODY_OPERATION_KEY,
  ProviderCustodyAdmissionGuard,
} from '../integrations/provider-custody-admission.guard';
import { ProviderCustodyController } from '../integrations/provider-custody.controller';
import { IntegrationsManagementController } from '../integrations/integrations-management.controller';
import { IntegrationsManagementService } from '../integrations/integrations-management.service';
import { issueBrowserBinding } from '../integrations/provider-custody-cookie.helper';
import { FilesService } from '../files/files.service';
import { SIGNED_URL_MAX_TTL_SECONDS } from '../storage/signed-url-lifetime.helper';
import { FileCategory } from '../files/dto';
import { FilesStorageService } from '../files/files-storage.service';
import { FileLifecycleService } from '../files/file-lifecycle.service';
import { FilesController } from '../files/files.controller';
import { FileLifecycleController } from '../files/file-lifecycle.controller';
import { ApiFileIssuanceController } from '../files/api-file-issuance.controller';
import {
  RESUMABLE_TRANSFER_AVAILABLE,
  readCapabilityDisclosure,
} from '../files/file-lifecycle-policy.helper';
import {
  PURGE_FAILED_MARKER,
  purgeExpiredFileObjects,
} from '../files/files-storage-gc.helper';
import { deliverPendingAccountSetup } from '../queues/provisioning-attempt-reconciliation.helper';
import { deliverInvoiceReminder } from '../finance/finance-reminder-delivery.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const LATER = '2027-11-10T12:00:00Z';
const PAST = '2026-01-01T00:00:00Z';
const REDIRECT = 'https://api.example.test/api/v1/integrations/oauth/callback';
const ALICE = { tenantId: 't1', principalId: 'u1' };
const TOKENS: ProviderTokenSet = {
  access_token: ['ya29', 'SECRET-ACCESS'].join('.'),
  refresh_token: '1//SECRET-REFRESH',
  expires_at: null,
  account_ref: 'acct-1',
  scopes: ['classroom.courses.readonly'],
};
const edgeRegistry: typeof import('./edge-function-registry.helper') =
  jest.requireActual('./edge-function-registry.helper');
const BACKEND_ROOT = resolve(__dirname, '../..');

// ───────────────────────────────────────────── OAuth doubles

function oauthHarness() {
  const starts: Array<Record<string, any>> = [];
  const settings: Array<Record<string, any>> = [];
  let redirect = REDIRECT;
  const exchangeCode = jest.fn().mockResolvedValue(TOKENS);
  const authorizationUrl = jest.fn(
    (p: { state: string; pkce_challenge: string; nonce: string }) =>
      `https://sandbox.provider.test/auth?state=${p.state}&code_challenge=${p.pkce_challenge}&nonce=${p.nonce}`,
  );
  const adapter: ProviderOAuthAdapter = {
    provider: 'google_classroom',
    integration_type: 'lms',
    environment: 'sandbox',
    product_version: 'classroom-v1',
    scopes: ['classroom.courses.readonly'],
    authorizationUrl: authorizationUrl as any,
    exchangeCode,
  };
  const prisma: any = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: 'KE' }),
    },
    integration_oauth_starts: {
      create: jest.fn(async ({ data }) => {
        const row = { id: `s${starts.length + 1}`, ...data };
        starts.push(row);
        return row;
      }),
      findFirst: jest.fn(
        async ({ where }) =>
          starts.find(
            (s) =>
              s.tenant_id === where.tenant_id &&
              s.state_hash === where.state_hash,
          ) ?? null,
      ),
      updateMany: jest.fn(async ({ where, data }) => {
        const row = starts.find(
          (s) =>
            s.id === where.id &&
            s.tenant_id === where.tenant_id &&
            !s.consumed_at &&
            s.expires_at > where.expires_at.gt,
        );
        if (!row) return { count: 0 };
        Object.assign(row, data);
        return { count: 1 };
      }),
    },
    integration_settings: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }) => settings.push(data)),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const encryption: any = {
    encrypt: (v: string) => `enc(${Buffer.from(v).toString('base64')})`,
    decrypt: (v: string) => Buffer.from(v.slice(4, -1), 'base64').toString(),
  };
  const decisions: any = {
    assertAdmitted: jest.fn().mockResolvedValue('dec-1'),
    invalidateAllForProvider: jest.fn().mockResolvedValue(1),
  };
  const service = new ProviderCustodyOAuthService(
    prisma,
    encryption,
    { get: () => redirect } as any,
    decisions,
    new Map([['google_classroom', adapter]]),
  );
  return {
    service,
    starts,
    settings,
    exchangeCode,
    authorizationUrl,
    decryptRef: encryption.decrypt as (v: string) => string,
    setRedirect: (uri: string) => {
      redirect = uri;
    },
  };
}
const stateOf = (url: string) => new URL(url).searchParams.get('state')!;

// ───────────────────────────────────────────── decision doubles

function decisionRow(over: Record<string, unknown> = {}) {
  return {
    id: 'dec-mpesa',
    tenant_id: 't1',
    catalogue_operation_id: 'finance.collection.mobile_money',
    provider: 'mpesa',
    product_version: 'daraja-v1',
    country: 'KE',
    currency: 'KES',
    account_ref: 'shortcode-174379',
    signing_key_ref: 'key-1',
    environment: 'sandbox',
    status: 'SANDBOX_VERIFIED',
    evidence_digest: 'sha256:x',
    evidence: [
      {
        kind: 'account_contract',
        digest: 'd1',
        environment: 'sandbox',
        valid_to: LATER,
      },
      {
        kind: 'callback_contract',
        digest: 'd2',
        environment: 'sandbox',
        valid_to: LATER,
      },
    ],
    required_evidence: ['account_contract', 'callback_contract'],
    admitted_purposes: [] as string[],
    valid_from: new Date(PAST),
    valid_to: null,
    created_at: NOW,
    ...over,
  };
}
function req(
  over: Partial<ProviderOperationRequest> = {},
): ProviderOperationRequest {
  return {
    catalogue_operation_id: 'finance.collection.mobile_money',
    provider: 'mpesa',
    product_version: 'daraja-v1',
    country: 'KE',
    currency: 'KES',
    account_ref: 'shortcode-174379',
    signing_key_ref: 'key-1',
    environment: 'sandbox',
    ...over,
  };
}
function decisionsHarness(rows: Array<Record<string, any>>) {
  const filterOf = (where: any): Record<string, unknown> => {
    const parts: any[] = Array.isArray(where?.AND) ? where.AND : [where ?? {}];
    return Object.assign(
      {},
      ...parts.map((p) => {
        const out: Record<string, unknown> = {};
        if (typeof p?.provider === 'string') out.provider = p.provider;
        if (typeof p?.catalogue_operation_id === 'string') {
          out.catalogue_operation_id = p.catalogue_operation_id;
        }
        return out;
      }),
    );
  };
  const prisma: any = {
    integration_provider_decisions: {
      findMany: jest.fn(async ({ where }) => {
        const f = filterOf(where);
        return rows.filter(
          (r) =>
            (r.tenant_id === 't1' || r.tenant_id === null) &&
            Object.entries(f).every(([k, v]) => r[k] === v),
        );
      }),
      updateMany: jest.fn(async ({ where, data }) => {
        const ids: string[] = where.id?.in ?? [];
        const hit = rows.filter(
          (r) =>
            r.tenant_id === where.tenant_id &&
            (ids.length === 0 || ids.includes(r.id)) &&
            (!where.provider || r.provider === where.provider) &&
            !['INVALIDATED', 'SUPERSEDED'].includes(r.status),
        );
        hit.forEach((r) => Object.assign(r, data));
        return { count: hit.length };
      }),
    },
  };
  return { prisma, service: new ProviderDecisionsService(prisma) };
}

// ───────────────────────────────────────────── file doubles

function filesHarness() {
  const PATH = 'tenant-1/document/2026/report.pdf';
  // INV-STORAGE-031: lifecycle proofs start with bytes matching the reservation,
  // including the PDF signature; provider metadata alone is not sufficient.
  const bytes = '%PDF-1.7\napproved-bytes';
  const objects = new Map<string, { bytes: string; etag: string }>([
    [PATH, { bytes, etag: 'etag-1' }],
  ]);
  const records = new Map<string, Record<string, any>>();
  const bucket = {
    list: jest.fn(async (dir: string, opts: { search: string }) => {
      const o = objects.get(`${dir}/${opts.search}`);
      return {
        data: o
          ? [
              {
                name: opts.search,
                metadata: {
                  mimetype: 'application/pdf',
                  size: o.bytes.length,
                  eTag: o.etag,
                },
              },
            ]
          : [],
        error: null,
      };
    }),
    download: jest.fn(async (path: string) => {
      const o = objects.get(path);
      return o
        ? { data: new Blob([o.bytes]), error: null }
        : { data: null, error: { message: 'not found' } };
    }),
    copy: jest.fn(async (from: string, to: string) => {
      if (objects.has(to)) return { data: null, error: { message: 'exists' } };
      objects.set(to, { ...objects.get(from)! });
      return { data: { path: to }, error: null };
    }),
    upload: jest.fn((path: string, bytes: Buffer) => {
      if (objects.has(path))
        return Promise.resolve({ data: null, error: { message: 'exists' } });
      objects.set(path, { bytes: bytes.toString(), etag: 'promoted-version' });
      return Promise.resolve({ data: { path }, error: null });
    }),
    remove: jest.fn().mockResolvedValue({ data: null, error: null }),
    createSignedUrl: jest.fn().mockResolvedValue({
      data: { signedUrl: 'https://storage.example/sign/promoted' },
      error: null,
    }),
  };
  const supabase: any = {
    getClient: () => ({ storage: { from: () => bucket } }),
  };
  const matches = (row: Record<string, any>, where: Record<string, any>) =>
    Object.entries(where).every(([k, v]) =>
      v === null ? row[k] == null : row[k] === v,
    );
  const prisma: any = {
    file_records: {
      findFirst: jest.fn(
        async ({ where }) =>
          [...records.values()].find((r) => matches(r, where)) ?? null,
      ),
      create: jest.fn(async ({ data }) => {
        const row = {
          id: `lc-${records.size + 1}`,
          deleted_at: null,
          created_at: NOW,
          ...data,
        };
        records.set(row.id, row);
        return row;
      }),
      updateMany: jest.fn(async ({ where, data }) => {
        const hit = [...records.values()].filter((r) => matches(r, where));
        hit.forEach((r) => Object.assign(r, data));
        return { count: hit.length };
      }),
    },
    file_upload_intents: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'intent-1',
        file_name: 'report.pdf',
        category: 'document',
        mime_type: 'application/pdf',
        size_bytes: BigInt(Buffer.byteLength(bytes)),
        path: PATH,
        organization_id: null,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
  };
  const scanner = {
    policy_version: 'test-scan-1',
    scan: jest.fn().mockResolvedValue('clean'),
  };
  const storage = new FilesStorageService(supabase, prisma);
  const files = new FilesService(supabase, prisma, storage, {} as any);
  const lifecycle = new FileLifecycleService(prisma, supabase, scanner);
  const confirm = () =>
    files.confirmUpload(
      { path: PATH, category: FileCategory.DOCUMENT },
      'tenant-1',
      'user-1',
      'report.pdf',
      'application/pdf',
      Buffer.byteLength(bytes),
    );
  return { PATH, objects, records, bucket, scanner, files, lifecycle, confirm };
}

let logged: string[] = [];
beforeAll(() => {
  for (const m of ['log', 'warn', 'error', 'debug', 'verbose'] as const) {
    jest
      .spyOn(Logger.prototype, m)
      .mockImplementation((msg: unknown) => void logged.push(String(msg)));
  }
});
beforeEach(() => {
  logged = [];
});
afterAll(() => jest.restoreAllMocks());

// ═════════════════════════════════════════════ BP-BLUEPRINT-0444-001

describe('BP-BLUEPRINT-0444-001 backend-owned delegated OAuth', () => {
  it('BP-BLUEPRINT-0444-001 FR-001 start creates a single-use, 10-minute record bound to principal, tenant, account, purpose, redirect and browser with S256 PKCE', async () => {
    const h = oauthHarness();
    const out = await h.service.start(
      ALICE,
      'google_classroom',
      'acct-1',
      'browser-A',
      NOW,
    );
    const state = stateOf(out.redirect_url);
    const rec = h.starts[0];
    expect(rec).toMatchObject({
      tenant_id: 't1',
      principal_id: 'u1',
      provider: 'google_classroom',
      purpose: 'integration.oauth.connect',
      account_ref: 'acct-1',
      consumed_at: null,
      state_hash: ceremonyHash(state),
      redirect_hash: ceremonyHash(REDIRECT),
      browser_binding_hash: ceremonyHash('browser-A'),
    });
    expect(rec.expires_at.getTime() - NOW.getTime()).toBe(OAUTH_START_TTL_MS);
    expect(OAUTH_START_TTL_MS).toBeLessThanOrEqual(10 * 60 * 1000);
    // PKCE: the challenge sent to the provider is S256 of the verifier the
    // server stored (encrypted); the nonce sent equals the stored nonce.
    const verifier = h.decryptRef(rec.pkce_ref);
    const url = new URL(out.redirect_url);
    expect(url.searchParams.get('code_challenge')).toBe(
      createHash('sha256').update(verifier, 'ascii').digest('base64url'),
    );
    expect(url.searchParams.get('nonce')).toBe(h.decryptRef(rec.nonce_ref));
    expect(h.authorizationUrl.mock.calls[0][0]).toMatchObject({
      pkce_method: 'S256',
      redirect_uri: REDIRECT,
    });
    // Two starts never share state.
    const second = await h.service.start(
      ALICE,
      'google_classroom',
      'acct-1',
      'browser-A',
      NOW,
    );
    expect(stateOf(second.redirect_url)).not.toBe(state);
    // Verification: the callback verifies state + PKCE verifier and consumes.
    await h.service.callback(ALICE, state, 'code', 'browser-A', NOW);
    expect(h.exchangeCode.mock.calls[0][0]).toMatchObject({
      code: 'code',
      pkce_verifier: verifier,
      redirect_uri: REDIRECT,
    });
    expect(rec.consumed_at).toEqual(NOW);
  });

  it('BP-BLUEPRINT-0444-001 FR-001 the initiating browser is bound through an HttpOnly, secure cookie scoped to the OAuth routes', () => {
    const res: any = { cookie: jest.fn() };
    const binding = issueBrowserBinding(res);
    const [name, value, opts] = res.cookie.mock.calls[0];
    expect(name).toBe('bp_oauth_bind');
    expect(value).toBe(binding);
    expect(opts).toMatchObject({
      httpOnly: true,
      secure: true,
      path: '/api/v1/integrations/oauth',
      maxAge: OAUTH_START_TTL_MS,
    });
  });

  it('BP-BLUEPRINT-0444-001 FR-002 a callback with a missing, consumed, expired or mismatched start record is refused before any provider call', async () => {
    const h = oauthHarness();
    const out = await h.service.start(
      ALICE,
      'google_classroom',
      'acct-1',
      'browser-A',
      NOW,
    );
    const state = stateOf(out.redirect_url);
    const refused = { code: ErrorCode.INTEGRATION_OAUTH_STATE_INVALID };
    const late = new Date(NOW.getTime() + OAUTH_START_TTL_MS + 1000);
    await expect(
      h.service.callback(ALICE, 'never-issued', 'c', 'browser-A', NOW),
    ).rejects.toMatchObject(refused);
    await expect(
      h.service.callback(ALICE, state, 'c', 'browser-B', NOW),
    ).rejects.toMatchObject(refused);
    await expect(
      h.service.callback(
        { ...ALICE, principalId: 'u2' },
        state,
        'c',
        'browser-A',
        NOW,
      ),
    ).rejects.toMatchObject(refused);
    await expect(
      h.service.callback(
        { ...ALICE, tenantId: 't2' },
        state,
        'c',
        'browser-A',
        NOW,
      ),
    ).rejects.toMatchObject(refused);
    await expect(
      h.service.callback(ALICE, state, 'c', 'browser-A', late),
    ).rejects.toMatchObject(refused);
    h.setRedirect('https://evil.example.test/cb');
    await expect(
      h.service.callback(ALICE, state, 'c', 'browser-A', NOW),
    ).rejects.toMatchObject(refused);
    h.setRedirect(REDIRECT);
    expect(h.exchangeCode).not.toHaveBeenCalled();
    // The code exchange is owned by NestJS: the one valid callback exchanges once.
    await h.service.callback(ALICE, state, 'c', 'browser-A', NOW);
    await expect(
      h.service.callback(ALICE, state, 'c', 'browser-A', NOW),
    ).rejects.toMatchObject(refused);
    expect(h.exchangeCode).toHaveBeenCalledTimes(1);
  });

  it('BP-BLUEPRINT-0444-001 FR-002 tokens returned for a different provider account than the start record names are discarded', async () => {
    const h = oauthHarness();
    const out = await h.service.start(
      ALICE,
      'google_classroom',
      'acct-1',
      'b',
      NOW,
    );
    h.exchangeCode.mockResolvedValueOnce({
      ...TOKENS,
      account_ref: 'someone-else',
    });
    await expect(
      h.service.callback(ALICE, stateOf(out.redirect_url), 'c', 'b', NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.INTEGRATION_OAUTH_STATE_INVALID,
    });
    expect(h.settings).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0444-001 FR-003 tokens are stored only encrypted and never appear in a response, redirect, cookie, log or error body', async () => {
    const h = oauthHarness();
    const out = await h.service.start(
      ALICE,
      'google_classroom',
      'acct-1',
      'b',
      NOW,
    );
    const state = stateOf(out.redirect_url);
    const done = await h.service.callback(ALICE, state, 'code-XYZ', 'b', NOW);
    expect(done).toEqual({
      provider: 'google_classroom',
      oauth_status: 'CONNECTED',
    });
    expect(containsProviderSecret(done)).toBe(false);
    expect(containsProviderSecret(out)).toBe(false);
    const stored = JSON.stringify(h.settings);
    expect(stored).not.toContain('SECRET-ACCESS');
    expect(stored).not.toContain('SECRET-REFRESH');
    expect(h.settings[0].oauth_token_encrypted).toMatch(/^enc\(/);
    // Token-bearing failure from the provider: the error body is generic.
    const out2 = await h.service.start(
      ALICE,
      'google_classroom',
      'acct-1',
      'b',
      NOW,
    );
    h.exchangeCode.mockRejectedValueOnce(
      new Error(['upstream said access_token=ya29', 'SECRET-ACCESS'].join('.')),
    );
    const err: any = await h.service
      .callback(ALICE, stateOf(out2.redirect_url), 'c2', 'b', NOW)
      .catch((e) => e);
    expect(JSON.stringify([err.message, err.getResponse?.()])).not.toMatch(
      /SECRET|ya29/,
    );
    // No log line carries a token, code, verifier or state.
    const lines = logged.join('\n');
    expect(lines).not.toMatch(/SECRET|ya29|code-XYZ/);
    expect(lines).not.toContain(state);
    expect(lines).not.toContain(h.decryptRef(h.starts[0].pkce_ref));
    // The callback redirects to a fixed route carrying no ceremony value.
    const oauthSvc = { callback: jest.fn().mockResolvedValue(done) };
    const ctrl = new ProviderCustodyController(oauthSvc as any);
    const res: any = { redirect: jest.fn(), clearCookie: jest.fn() };
    await ctrl.callback(
      { state, code: 'code-XYZ' } as any,
      {
        user: { sub: 'u1', tenant_id: 't1' },
        headers: { cookie: 'bp_oauth_bind=b' },
      } as any,
      res,
    );
    const [, target] = res.redirect.mock.calls[0];
    expect(target).toBe('/settings/integrations');
    expect(target).not.toMatch(/state|code|token/i);
  });

  it('BP-BLUEPRINT-0444-001 FR-003 business effects run only through an independently gated backend operation', () => {
    const tagged = (cls: any, m: string) =>
      Reflect.getMetadata(PROVIDER_CUSTODY_OPERATION_KEY, cls.prototype[m]);
    expect(
      tagged(IntegrationsManagementController, 'syncGoogleClassroom'),
    ).toBe('integrations.classroom_sync');
    for (const m of ['start', 'callback', 'disconnect']) {
      expect(tagged(ProviderCustodyController, m)).toBe(
        'integrations.delegated_oauth',
      );
    }
    const guards: unknown[] =
      Reflect.getMetadata('__guards__', ProviderCustodyController) ?? [];
    expect(guards).toContain(ProviderCustodyAdmissionGuard);
  });

  it('BP-BLUEPRINT-0444-001 FR-004 a browser SDK or public capability is admitted only by a full accepted contract and never widens token custody', () => {
    expect(ACCEPTED_BROWSER_SDK_EXCEPTIONS).toHaveLength(0);
    expect(browserSdkExceptionAdmits('zoom')).toBe(false);
    const full = {
      provider: 'zoom',
      accepted_adr_ref: 'ADR-900',
      minimum_authority: ['meeting.join'],
      allowed_origin: 'https://portal.example.test',
      max_lifetime_seconds: 300,
      effect: 'join',
      recovery: 'revoke',
      exposes_delegated_token: false,
    };
    expect(browserSdkExceptionAdmits('zoom', [full])).toBe(true);
    for (const broken of [
      { exposes_delegated_token: true },
      { accepted_adr_ref: null },
      { minimum_authority: [] },
      { allowed_origin: 'http://portal.example.test' },
      { max_lifetime_seconds: 86400 },
      { effect: '' },
      { recovery: '' },
    ]) {
      expect(
        browserSdkExceptionAdmits('zoom', [{ ...full, ...broken } as any]),
      ).toBe(false);
    }
    // FR-003 is not widened by any exception: token-bearing payloads stay flagged.
    expect(containsProviderSecret({ data: { access_token: 'x' } })).toBe(true);
    expect(containsProviderSecret({ nested: { refresh_token: 'x' } })).toBe(
      true,
    );
  });
});

// ═════════════════════════════════════════════ BP-BLUEPRINT-0445-001

describe('BP-BLUEPRINT-0445-001 prototype integrations stay off', () => {
  it('BP-BLUEPRINT-0445-001 FR-005 the server returns only the server-built authorization redirect; no token reaches the client and sync ignores browser payloads', async () => {
    const h = oauthHarness();
    const out = await h.service.start(
      ALICE,
      'google_classroom',
      'acct-1',
      'b',
      NOW,
    );
    expect(Object.keys(out).sort()).toEqual(['expires_at', 'redirect_url']);
    expect(h.authorizationUrl).toHaveBeenCalledTimes(1);
    await h.service.callback(ALICE, stateOf(out.redirect_url), 'c', 'b', NOW);
    expect(JSON.stringify(out)).not.toMatch(/SECRET/);
    // Browser-forwarded provider payload is never read as truth: the real
    // service refuses with no read or write, whatever the body carries.
    const mgmt = Object.create(IntegrationsManagementService.prototype);
    try {
      mgmt.syncGoogleClassroom('t1');
      throw new Error('sync accepted');
    } catch (e: any) {
      expect(e.code).toBe(ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED);
    }
  });

  it('BP-BLUEPRINT-0445-001 FR-006 every provider-custody operation is denied at the server boundary in a non-production runtime', () => {
    const guard = new ProviderCustodyAdmissionGuard(new Reflector());
    expect(
      Object.values(PROVIDER_CUSTODY_FLAGS).every((v) => v === false),
    ).toBe(true);
    for (const [cls, m] of [
      [ProviderCustodyController, 'start'],
      [ProviderCustodyController, 'callback'],
      [IntegrationsManagementController, 'syncGoogleClassroom'],
    ] as const) {
      const ctx: any = {
        getHandler: () => cls.prototype[m],
        getClass: () => cls,
      };
      try {
        guard.canActivate(ctx);
        throw new Error(`${m} admitted`);
      } catch (e: any) {
        expect(e.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
        expect(e.getStatus()).toBe(404);
      }
    }
    // Undiscoverable: with no reviewed adapter a provider cannot even start.
    const none = new ProviderCustodyOAuthService(
      {} as any,
      {} as any,
      { get: () => REDIRECT } as any,
      {} as any,
      new Map(),
    );
    return expect(
      none.start(ALICE, 'zoom', 'a', 'b', NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
    });
  });

  it('BP-BLUEPRINT-0445-001 FR-007 INV-SEC-023 is a falsifiable canonical clause that the implementation satisfies', () => {
    // Implementation side of the clause (always asserted).
    expect(OAUTH_START_TTL_MS).toBeLessThanOrEqual(10 * 60 * 1000);
    expect(ceremonyHash('x')).toMatch(/^[0-9a-f]{64}$/);
    // Code-side proof of the clause's substance (single-use, PKCE S256),
    // independent of whether docs/ is mounted.
    const sec = generateCeremonySecrets();
    expect(sec.pkce_method).toBe('S256');
    expect(sec.pkce_challenge).toBe(
      createHash('sha256')
        .update(sec.pkce_verifier, 'ascii')
        .digest('base64url'),
    );
    const binding = {
      tenant_id: 't1',
      organization_id: null,
      principal_id: 'u1',
      provider: 'p',
      purpose: 'x',
      redirect_uri: 'https://r/cb',
      browser_binding: 'b',
    };
    const cb = {
      tenant_id: 't1',
      principal_id: 'u1',
      redirect_uri: 'https://r/cb',
      browser_binding: 'b',
    };
    const rec = buildStartRecord(binding, sec, NOW);
    expect(verifyCallback(rec, cb, NOW)).toBeNull();
    expect(verifyCallback({ ...rec, consumed_at: NOW }, cb, NOW)).toBe(
      'consumed',
    );
    expect(
      verifyCallback(rec, cb, new Date(NOW.getTime() + OAUTH_START_TTL_MS)),
    ).toBe('expired');
  });
});

// ═════════════════════════════════════════════ BP-BLUEPRINT-0446-001

describe('BP-BLUEPRINT-0446-001 quarantine-first storage lifecycle', () => {
  it('BP-BLUEPRINT-0446-001 FR-008 confirm only quarantines; attach and read need a separate scan to USABLE', async () => {
    const h = filesHarness();
    const c = await h.confirm();
    expect(c.lifecycleState).toBe('QUARANTINED');
    expect(h.scanner.scan).not.toHaveBeenCalled();
    await expect(
      h.lifecycle.attach('tenant-1', c.id, 'student', 's1'),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_USABLE });
    await expect(h.files.getFile(c.id, 'tenant-1')).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_USABLE,
    });
    const promoted = await h.lifecycle.promote('tenant-1', c.id, 'scanner-1');
    expect(promoted.lifecycle_state).toBe('USABLE');
    expect(h.scanner.scan).toHaveBeenCalledTimes(1);
    await expect(
      h.lifecycle.attach('tenant-1', c.id, 'student', 's1'),
    ).resolves.toMatchObject({ entity_id: 's1' });
    // A rejected scan verdict is terminal: never attachable.
    const r = filesHarness();
    const rc = await r.confirm();
    r.scanner.scan.mockResolvedValueOnce('infected');
    expect(
      (await r.lifecycle.promote('tenant-1', rc.id, 'scanner-1'))
        .lifecycle_state,
    ).toBe('REJECTED');
    await expect(
      r.lifecycle.attach('tenant-1', rc.id, 'student', 's1'),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_USABLE });
  });

  it('BP-BLUEPRINT-0446-001 FR-009 a staging overwrite never becomes usable and only the immutable promoted copy is served', async () => {
    const h = filesHarness();
    const c = await h.confirm();
    h.objects.set(h.PATH, { bytes: 'substituted-bytes', etag: 'etag-2' });
    const v = await h.lifecycle.promote('tenant-1', c.id, 'scanner-1');
    expect(v.lifecycle_state).toBe('REJECTED');
    expect(h.records.get(c.id)!.lifecycle_state).not.toBe('USABLE');
    await expect(
      h.lifecycle.promote('tenant-1', c.id, 'scanner-1'),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_USABLE });
    // Control: after a clean promotion, overwriting staging cannot change what is served.
    const ok = filesHarness();
    const oc = await ok.confirm();
    await ok.lifecycle.promote('tenant-1', oc.id, 'scanner-1');
    ok.objects.set(ok.PATH, { bytes: 'substituted-bytes', etag: 'etag-2' });
    await ok.files.getFile(oc.id, 'tenant-1');
    const last = ok.bucket.createSignedUrl.mock.calls.at(-1)![0];
    expect(last).toContain('/promoted/');
    expect(last).not.toBe(ok.PATH);
  });

  it('BP-BLUEPRINT-0446-001 FR-009 resumable/TUS transfer stays unavailable while API-FILE-002 is open', () => {
    expect(RESUMABLE_TRANSFER_AVAILABLE).toBe(false);
    for (const cls of [
      FilesController,
      FileLifecycleController,
      ApiFileIssuanceController,
    ]) {
      const base: string = Reflect.getMetadata('path', cls) ?? '';
      for (const name of Object.getOwnPropertyNames(cls.prototype)) {
        const sub = Reflect.getMetadata('path', (cls.prototype as any)[name]);
        if (typeof sub !== 'string') continue;
        expect(`${base}/${sub}`).not.toMatch(/resumable|\btus\b|upload\/tus/i);
      }
    }
  });

  it('BP-BLUEPRINT-0446-001 FR-010 download rechecks current authority on every request and states an explicit, non-recallable residual lifetime', async () => {
    const h = filesHarness();
    const c = await h.confirm();
    await h.lifecycle.promote('tenant-1', c.id, 'scanner-1');
    h.records.get(c.id)!.uploaded_by = 'parent-1';
    const caller = { userId: 'parent-1', roles: ['parent'] };
    const first = await h.files.getFile(c.id, 'tenant-1', caller);
    expect(first.residualLifetimeSeconds).toBe(SIGNED_URL_MAX_TTL_SECONDS);
    expect(first.expiresAt).toEqual(expect.any(String));
    const issued = h.bucket.createSignedUrl.mock.calls.length;
    // Authority changes: the very next download is refused and mints nothing.
    h.records.get(c.id)!.uploaded_by = 'someone-else';
    await expect(
      h.files.getFile(c.id, 'tenant-1', caller),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_FOUND });
    expect(h.bucket.createSignedUrl.mock.calls.length).toBe(issued);
    // Lifecycle regression is also rechecked.
    h.records.get(c.id)!.lifecycle_state = 'QUARANTINED';
    await expect(h.files.getFile(c.id, 'tenant-1')).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_USABLE,
    });
    expect(readCapabilityDisclosure(NOW)).toEqual({
      expires_at: new Date(
        NOW.getTime() + SIGNED_URL_MAX_TTL_SECONDS * 1000,
      ).toISOString(),
      residual_lifetime_seconds: SIGNED_URL_MAX_TTL_SECONDS,
      recallable: false,
    });
  });
});

// ═════════════════════════════════════════════ BP-BLUEPRINT-0447-001

describe('BP-BLUEPRINT-0447-001 retained Edge Functions and checked results', () => {
  it('BP-BLUEPRINT-0447-001 FR-011 a retained Edge Function has a stable release id, a backend/provider caller set and tenant and effect gates; no client or unknown caller is admitted', () => {
    const retained = edgeRegistry.EDGE_FUNCTION_REGISTRY.filter(
      (r) => r.retention === 'RETAINED',
    );
    expect(retained.map((r) => r.name).sort()).toEqual([
      'send-invitation-email',
      'send-sms',
      'send-whatsapp',
    ]);
    for (const r of retained) {
      expect(r.release_id).toMatch(/^EDGE\.[A-Z0-9_]+\.R\d+$/);
      expect(r.callers.length).toBeGreaterThan(0);
      expect(
        r.callers.every((c) => c === 'backend' || c.startsWith('provider:')),
      ).toBe(true);
      expect(r.tenant_gate).toBe('server_derived_tenant');
      expect(r.effect).not.toBe('none');
      expect(edgeRegistry.edgeInvocationAdmitted(r.name, 'backend')).toBe(true);
      expect(edgeRegistry.edgeInvocationAdmitted(r.name, 'client' as any)).toBe(
        false,
      );
      for (const site of r.backend_call_sites) {
        expect(readFileSync(join(BACKEND_ROOT, site), 'utf8')).toContain(
          'edgeInvocationAdmitted(',
        );
      }
    }
    for (const r of edgeRegistry.EDGE_FUNCTION_REGISTRY.filter(
      (x) => x.retention !== 'RETAINED',
    )) {
      expect(edgeRegistry.edgeInvocationAdmitted(r.name, 'backend')).toBe(
        false,
      );
    }
    expect(
      edgeRegistry.edgeInvocationAdmitted(
        'get-integration-credentials',
        'backend',
      ),
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0447-001 FR-011 an unadmitted function is never invoked and the attempt fails', async () => {
    jest
      .spyOn(edgeRegistry, 'edgeInvocationAdmitted')
      .mockReturnValueOnce(false);
    const invoke = jest.fn();
    const generateLink = jest.fn();
    await expect(
      deliverPendingAccountSetup(
        { auth: { admin: { generateLink } }, functions: { invoke } } as any,
        {
          schema_version: 1,
          normalized_email: 'a@b.test',
          role: 'teacher',
          frontend_url: 'https://portal.example.test',
          expected_resources: [],
          effect_fingerprint: 'fp',
          owner_token: 'ot',
          stage: 'setup_pending',
          auth_user_id: 'a1',
          updated_at: NOW.toISOString(),
        } as any,
        't1',
        'service-key',
      ),
    ).rejects.toThrow(/not admitted/);
    expect(invoke).not.toHaveBeenCalled();
    expect(generateLink).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0447-001 FR-012 a resolved { error } from storage, an Edge invoke or a relay fails the operation and retains the row', async () => {
    // storage reaper: remove resolves with { error }; the row is retained.
    const del = jest.fn();
    const logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const remove = jest
      .fn()
      .mockResolvedValue({ data: null, error: { message: 'bucket down' } });
    const res = await purgeExpiredFileObjects({
      prisma: {
        file_records: {
          findMany: jest
            .fn()
            .mockResolvedValueOnce([
              {
                id: 'f1',
                path: 'tenant-1/document/2026/old.pdf',
                tenant_id: 'tenant-1',
                promoted_path: null,
              },
            ])
            .mockResolvedValue([]),
          findFirst: jest.fn().mockResolvedValue(null),
          delete: del,
        },
        // Feature 55 GR-11: the hold check locks no rows here.
        $queryRaw: jest.fn().mockResolvedValue([]),
        $transaction(run: (tx: unknown) => unknown) {
          return run(this);
        },
      } as any,
      client: { storage: { from: () => ({ remove }) } },
      logger: logger as any,
      bucket: 'uploads',
    });
    expect(res).toEqual({ scanned: 1, purged: 0, failed: 1 });
    expect(del).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining(PURGE_FAILED_MARKER),
    );
    // relay invoke resolves with { error } (no throw): reported failed.
    const invoke = jest
      .fn()
      .mockResolvedValue({ data: { success: true }, error: { message: 'x' } });
    const out = await deliverInvoiceReminder({
      channel: 'sms',
      phones: ['+254700000001'],
      tenantId: 't1',
      invoiceId: 'i1',
      dispatchId: 'd1',
      relay: { functions: { invoke } } as any,
    });
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(out.status).toBe('failed');
    // storage copy resolves { error } during promotion: the file stays QUARANTINED.
    const h = filesHarness();
    const c = await h.confirm();
    h.bucket.upload.mockResolvedValueOnce({
      data: null,
      error: { message: 'copy failed' },
    });
    await expect(
      h.lifecycle.promote('tenant-1', c.id, 'scanner-1'),
    ).rejects.toBeDefined();
    expect(h.records.get(c.id)!.lifecycle_state).toBe('QUARANTINED');
  });
});

// ═════════════════════════════════════════════ BP-INT-PROVIDER-001

describe('BP-INT-PROVIDER-001 per-operation provider decision', () => {
  const full = (env: 'sandbox' | 'live' = 'live') =>
    ENABLED_MATRIX_EVIDENCE.map((k) => ({
      kind: k,
      digest: `d-${k}`,
      environment: env,
      valid_to: LATER,
    }));

  it('BP-INT-PROVIDER-001 FR-013 the matrix names every column for an enabled provider: exact scope, evidence kinds and sandbox/live status, else a live effect is denied', () => {
    for (const col of [
      'account_contract',
      'credential_custody',
      'callback_contract',
      'money_semantics',
      'limits',
      'cost_ownership',
      'health_signal',
      'reconciliation_runbook',
    ]) {
      expect(PROVIDER_EVIDENCE_KINDS).toContain(col);
      expect(
        matrixGaps({
          required_evidence: ENABLED_MATRIX_EVIDENCE.filter(
            (k) => k !== col,
          ) as any,
        }),
      ).toEqual([col]);
    }
    const base = {
      id: 'd',
      catalogue_operation_id: 'finance.collection.mobile_money',
      provider: 'mpesa',
      product_version: 'v1',
      country: 'KE',
      currency: 'KES',
      account_ref: 'acct',
      signing_key_ref: 'k',
      environment: 'live' as const,
      status: 'LIVE_APPROVED' as const,
      valid_from: new Date(PAST),
      valid_to: null,
    };
    const ev = (kinds: readonly string[]) =>
      kinds.map((kind) => ({
        kind: kind as any,
        digest: 'x',
        environment: 'live' as const,
        valid_to: null,
        revoked: false,
      }));
    const complete = {
      ...base,
      required_evidence: [...ENABLED_MATRIX_EVIDENCE],
      evidence: ev(ENABLED_MATRIX_EVIDENCE),
    };
    const partial = {
      ...base,
      required_evidence: ['account_contract', 'callback_contract'] as any,
      evidence: ev(['account_contract', 'callback_contract']),
    };
    const facts = (d: any) => ({
      decision: d,
      release_authority_enforced: true,
      profile_admits_operation: true,
      now: NOW,
    });
    expect(deriveOperationStatus(facts(complete))).toBe('ENABLED');
    expect(deriveOperationStatus(facts(partial))).not.toBe('ENABLED');
    expect(advertisedOperations([complete], NOW, true)).toEqual([
      base.catalogue_operation_id,
    ]);
    expect(advertisedOperations([partial], NOW, true)).toEqual([]);
    const live = req({
      product_version: 'v1',
      account_ref: 'acct',
      signing_key_ref: 'k',
      environment: 'live',
    });
    expect(decideProviderOperation(live, [complete], NOW, true)).toMatchObject({
      kind: 'allow',
    });
    expect(decideProviderOperation(live, [partial], NOW, true)).toMatchObject({
      kind: 'deny',
      reason: 'evidence_missing',
    });
  });

  it('BP-INT-PROVIDER-001 FR-013 the decision is versioned and exact: another version, account or signing key is denied', async () => {
    const { service } = decisionsHarness([
      decisionRow({
        evidence: full('sandbox'),
        required_evidence: [...ENABLED_MATRIX_EVIDENCE],
      }),
    ]);
    await expect(service.evaluate('t1', req(), NOW)).resolves.toMatchObject({
      kind: 'allow',
    });
    for (const [over, reason] of [
      [{ product_version: 'daraja-v2' }, 'product_version_mismatch'],
      [{ account_ref: 'other-merchant' }, 'account_mismatch'],
      [{ signing_key_ref: 'key-2' }, 'signing_key_mismatch'],
    ] as Array<[Partial<ProviderOperationRequest>, string]>) {
      await expect(
        service.evaluate('t1', req(over), NOW),
      ).resolves.toMatchObject({ kind: 'deny', reason });
    }
  });

  it('BP-INT-PROVIDER-001 FR-014 lost evidence, revoked credentials, drift or a failed audit-receipt retention stop only the dependent capability and leave reconciliation and unrelated providers available', async () => {
    const email = decisionRow({
      id: 'dec-email',
      catalogue_operation_id: 'communication.email.dispatch',
      provider: 'email_gateway',
      currency: null,
      required_evidence: ['account_contract'],
      evidence: [
        {
          kind: 'account_contract',
          digest: 'e',
          environment: 'sandbox',
          valid_to: LATER,
        },
      ],
    });
    const emailReq = req({
      catalogue_operation_id: 'communication.email.dispatch',
      provider: 'email_gateway',
      currency: null,
    });
    const bad: Array<[string, Record<string, unknown>, string]> = [
      [
        'missing evidence',
        {
          evidence: [full('sandbox')[0]],
          required_evidence: ['account_contract', 'callback_contract'],
        },
        'evidence_missing',
      ],
      [
        'expired evidence',
        {
          evidence: [
            {
              kind: 'account_contract',
              digest: 'a',
              environment: 'sandbox',
              valid_to: PAST,
            },
            {
              kind: 'callback_contract',
              digest: 'b',
              environment: 'sandbox',
              valid_to: LATER,
            },
          ],
        },
        'evidence_expired',
      ],
      [
        'revoked credentials',
        {
          evidence: [
            {
              kind: 'account_contract',
              digest: 'a',
              environment: 'sandbox',
              valid_to: LATER,
              revoked: true,
            },
            {
              kind: 'callback_contract',
              digest: 'b',
              environment: 'sandbox',
              valid_to: LATER,
            },
          ],
        },
        'evidence_revoked',
      ],
      [
        'contradictory evidence',
        {
          evidence: [
            {
              kind: 'account_contract',
              digest: 'a',
              environment: 'sandbox',
              valid_to: LATER,
              contradicted: true,
            },
            {
              kind: 'callback_contract',
              digest: 'b',
              environment: 'sandbox',
              valid_to: LATER,
            },
          ],
        },
        'evidence_contradicted',
      ],
      [
        'failed audit receipt retention',
        {
          required_evidence: ['account_contract', 'audit_receipt_retention'],
          evidence: [
            {
              kind: 'account_contract',
              digest: 'a',
              environment: 'sandbox',
              valid_to: LATER,
            },
          ],
        },
        'evidence_missing',
      ],
      [
        'sandbox-only live',
        { environment: 'live', status: 'LIVE_APPROVED' },
        'evidence_sandbox_only',
      ],
    ];
    for (const [label, over, reason] of bad) {
      const { service } = decisionsHarness([decisionRow(over), email]);
      const r = await service.evaluate(
        't1',
        req({ environment: (over.environment as any) ?? 'sandbox' }),
        NOW,
      );
      expect({ label, ...r }).toMatchObject({ label, kind: 'deny', reason });
      await expect(
        service.evaluate('t1', emailReq, NOW),
      ).resolves.toMatchObject({ kind: 'allow', decision_id: 'dec-email' });
      await expect(
        service.evaluate(
          't1',
          req({
            environment: (over.environment as any) ?? 'sandbox',
            reconciliation_of_started_effect: true,
          }),
          NOW,
        ),
      ).resolves.toMatchObject({ kind: 'allow', reconciliation_only: true });
    }
    // Drift: a changed binding invalidates only that provider's decision.
    const rows = [decisionRow(), email];
    const { service } = decisionsHarness(rows);
    await expect(
      service.invalidateOnChange(
        't1',
        { provider: 'mpesa', account_ref: 'new' },
        'drift',
        NOW,
      ),
    ).resolves.toBe(1);
    expect(rows[1].status).toBe('SANDBOX_VERIFIED');
    await expect(service.assertAdmitted('t1', emailReq, NOW)).resolves.toBe(
      'dec-email',
    );
    await expect(
      service.assertAdmitted('t1', req(), NOW),
    ).rejects.toMatchObject({ code: ErrorCode.PROVIDER_EVIDENCE_STALE });
  });

  it('BP-INT-PROVIDER-001 FR-015 an unapproved factor, channel or specialist operation is unreachable by direct invocation and discovery despite an installed SDK, mock or route', async () => {
    const { service } = decisionsHarness([decisionRow()]);
    for (const op of [
      'auth.factor.sms_otp',
      'communication.sms.dispatch',
      'communication.whatsapp.dispatch',
      'finance.payout.mobile_money',
    ]) {
      await expect(
        service.assertAdmitted('t1', req({ catalogue_operation_id: op }), NOW),
      ).rejects.toMatchObject({
        code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
      });
    }
    expect(await service.advertised('t1', 'mpesa', NOW)).not.toContain(
      'auth.factor.sms_otp',
    );
    expect(await service.advertised('t1', 'zoom', NOW)).toEqual([]);
    // A mock provider with a route is still denied: only an exact decision admits.
    await expect(
      service.assertAdmitted('t1', req({ provider: 'mock_provider' }), NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
    });
    // Route level: the guard denies the compiled route in every runtime.
    const guard = new ProviderCustodyAdmissionGuard(new Reflector());
    const ctx: any = {
      getHandler: () =>
        IntegrationsManagementController.prototype.syncGoogleClassroom,
      getClass: () => IntegrationsManagementController,
    };
    expect(() => guard.canActivate(ctx)).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
  });
});
