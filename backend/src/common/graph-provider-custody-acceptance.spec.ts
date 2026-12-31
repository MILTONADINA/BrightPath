/**
 * Feature 73 (BPB-PROVIDER-CUSTODY) D5 acceptance spec.
 *
 * One case per acceptance criterion in the Test Coverage Map, named
 * `provider custody acceptance <AC> <title>`. Each case drives the REAL
 * services/helpers (ProviderCustodyOAuthService, ProviderDecisionsService,
 * FilesService + FileLifecycleService, the storage reaper and the Edge
 * Function call sites) with in-memory doubles for Prisma, Supabase and the
 * provider adapters. No live provider, network or database is touched.
 *
 * A trailing block covers rows FR-011, FR-012 and US-73.4 (retained Edge
 * Functions are admitted before every backend invoke and fail closed).
 */
import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import { join, resolve } from 'path';
import { Logger } from '@nestjs/common';
import * as edgeRegistry from './edge-function-registry.helper';
import { ErrorCode } from './errors/error-codes';
import type { ProviderOperationRequest } from './graph-provider-custody-policy-helper';
import { ProviderCustodyOAuthService } from '../integrations/provider-custody-oauth.service';
import { ProviderDecisionsService } from '../integrations/provider-decisions.service';
import type {
  ProviderOAuthAdapter,
  ProviderTokenSet,
} from '../integrations/provider-custody.helper';
import {
  ceremonyHash,
  containsProviderSecret,
} from '../integrations/provider-custody-oauth-policy.helper';
import { FilesService } from '../files/files.service';
import { SIGNED_URL_MAX_TTL_SECONDS } from '../storage/signed-url-lifetime.helper';
import { FileCategory } from '../files/dto';
import { FilesStorageService } from '../files/files-storage.service';
import { FileLifecycleService } from '../files/file-lifecycle.service';
import {
  PURGE_FAILED_MARKER,
  purgeExpiredFileObjects,
} from '../files/files-storage-gc.helper';
import { deliverPendingAccountSetup } from '../queues/provisioning-attempt-reconciliation.helper';
import { deliverInvoiceReminder } from '../finance/finance-reminder-delivery.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const LATER = '2027-11-10T12:00:00Z';
const PAST = '2026-01-01T00:00:00Z';

// ───────────────────────────────────────────── OAuth ceremony doubles

const REDIRECT = 'https://api.example.test/api/v1/integrations/oauth/callback';
const ADMIN_A = { tenantId: 't1', principalId: 'admin-a' };
const TOKENS: ProviderTokenSet = {
  access_token: ['ya29', 'SECRET-ACCESS'].join('.'),
  refresh_token: '1//SECRET-REFRESH',
  expires_at: null,
  account_ref: 'acct-1',
  scopes: ['classroom.courses.readonly'],
};

function oauthHarness() {
  const starts: Array<Record<string, any>> = [];
  const settings: Array<Record<string, unknown>> = [];
  let redirect = REDIRECT;
  const exchangeCode = jest.fn().mockResolvedValue(TOKENS);
  const adapter: ProviderOAuthAdapter = {
    provider: 'google_classroom',
    integration_type: 'lms',
    environment: 'sandbox',
    product_version: 'classroom-v1',
    scopes: ['classroom.courses.readonly'],
    authorizationUrl: (p) =>
      `https://sandbox.provider.test/auth?state=${p.state}&code_challenge=${p.pkce_challenge}`,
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
  const config: any = { get: () => redirect };
  const decisions: any = {
    assertAdmitted: jest.fn().mockResolvedValue('dec-1'),
    invalidateAllForProvider: jest.fn().mockResolvedValue(1),
  };
  const service = new ProviderCustodyOAuthService(
    prisma,
    encryption,
    config,
    decisions,
    new Map([['google_classroom', adapter]]),
  );
  return {
    service,
    starts,
    settings,
    exchangeCode,
    setRedirect: (uri: string) => {
      redirect = uri;
    },
  };
}

const stateOf = (url: string) => new URL(url).searchParams.get('state')!;

// ───────────────────────────────────────────── provider decision doubles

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

function mpesaReq(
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

/** Stateful decision table: findMany honours provider/operation filters. */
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

// ───────────────────────────────────────────── file lifecycle doubles

function filesHarness() {
  const PATH = 'tenant-1/document/2026/report.pdf';
  // INV-STORAGE-031: the positive control must satisfy reserved size/type and
  // the byte signature before the separate quarantine/promotion proof runs.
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
      // Feature 26 FR-012: the reservation carries the server-chosen object
      // path and its school leaf; confirm derives the path from it.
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
    // The confirming caller's live role rows (tenant-wide admin).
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
  return { PATH, objects, records, bucket, files, lifecycle, confirm };
}

// Call sites are backend-relative; resolve them from this package root so the
// canonical backend-only mount reads the same files.
const BACKEND_ROOT = resolve(__dirname, '../..');

// ═════════════════════════════════════════════ acceptance cases

describe('provider custody acceptance', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  afterAll(() => jest.restoreAllMocks());

  it('BP-BLUEPRINT-0444-AC-001 OAuth state replayed under another browser, principal or redirect is refused', async () => {
    const h = oauthHarness();
    const started = await h.service.start(
      ADMIN_A,
      'google_classroom',
      'acct-1',
      'browser-A',
      NOW,
    );
    const state = stateOf(started.redirect_url);
    const refused = { code: ErrorCode.INTEGRATION_OAUTH_STATE_INVALID };

    await expect(
      h.service.callback(ADMIN_A, state, 'code', 'browser-B', NOW),
    ).rejects.toMatchObject(refused);
    await expect(
      h.service.callback(
        { tenantId: 't1', principalId: 'admin-b' },
        state,
        'code',
        'browser-A',
        NOW,
      ),
    ).rejects.toMatchObject(refused);
    h.setRedirect('https://api.example.test/api/v1/other/callback');
    await expect(
      h.service.callback(ADMIN_A, state, 'code', 'browser-A', NOW),
    ).rejects.toMatchObject(refused);
    // Refused before any provider call.
    expect(h.exchangeCode).not.toHaveBeenCalled();

    h.setRedirect(REDIRECT);
    const done = await h.service.callback(
      ADMIN_A,
      state,
      'code',
      'browser-A',
      NOW,
    );
    expect(containsProviderSecret(done)).toBe(false);
    expect(JSON.stringify(done)).not.toContain('SECRET');
    // The start record is single use.
    await expect(
      h.service.callback(ADMIN_A, state, 'code', 'browser-A', NOW),
    ).rejects.toMatchObject(refused);
    expect(h.exchangeCode).toHaveBeenCalledTimes(1);
    // Only hashes of state/browser/redirect are persisted.
    expect(h.starts[0].state_hash).toBe(ceremonyHash(state));
    expect(JSON.stringify(h.starts[0])).not.toContain(state);
    expect(JSON.stringify(h.starts[0])).not.toContain('browser-A');
  });

  it('BP-BLUEPRINT-0445-AC-001 Browser-built authorization URLs and Bearer provider calls are removed', async () => {
    // Server side: start returns only the redirect and expiry; tokens are
    // stored encrypted and never returned.
    const h = oauthHarness();
    const started = await h.service.start(
      ADMIN_A,
      'google_classroom',
      'acct-1',
      'browser-A',
      NOW,
    );
    expect(Object.keys(started).sort()).toEqual(['expires_at', 'redirect_url']);
    await h.service.callback(
      ADMIN_A,
      stateOf(started.redirect_url),
      'code',
      'browser-A',
      NOW,
    );
    expect(JSON.stringify(h.settings)).not.toContain('SECRET-ACCESS');
  });

  it('BP-BLUEPRINT-0446-AC-001 Staging overwrite cannot become a usable file', async () => {
    const h = filesHarness();
    const confirmed = await h.confirm();
    expect(confirmed.lifecycleState).toBe('QUARANTINED');
    expect(confirmed.signedUrl).toBeUndefined();
    expect(h.records.get(confirmed.id)!.confirmed_hash).toBe(
      createHash('sha256').update('%PDF-1.7\napproved-bytes').digest('hex'),
    );

    h.objects.set(h.PATH, { bytes: 'substituted-bytes', etag: 'etag-2' });
    const verdict = await h.lifecycle.promote(
      'tenant-1',
      confirmed.id,
      'scanner-1',
    );
    expect(verdict.lifecycle_state).toBe('REJECTED');
    expect(h.records.get(confirmed.id)!.lifecycle_state).toBe('REJECTED');
    await expect(
      h.lifecycle.attach('tenant-1', confirmed.id, 'student', 'stu-1'),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_USABLE });
    await expect(
      h.files.getFile(confirmed.id, 'tenant-1'),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_USABLE });

    // Control: unmodified bytes promote to an immutable copy that is served
    // with an explicit residual lifetime.
    const h2 = filesHarness();
    const ok = await h2.confirm();
    const promoted = await h2.lifecycle.promote('tenant-1', ok.id, 'scanner-1');
    expect(promoted.lifecycle_state).toBe('USABLE');
    h2.objects.set(h2.PATH, { bytes: 'substituted-bytes', etag: 'etag-2' });
    const read = await h2.files.getFile(ok.id, 'tenant-1');
    const calls = h2.bucket.createSignedUrl.mock.calls;
    expect(calls[calls.length - 1][0]).toContain('/promoted/');
    expect(read.residualLifetimeSeconds).toBe(SIGNED_URL_MAX_TTL_SECONDS);
    expect(read.expiresAt).toEqual(expect.any(String));
  });

  it('BP-BLUEPRINT-0447-AC-001 A resolved Supabase error is detected and retained', async () => {
    // Storage reaper: remove() RESOLVES with { error } and never throws.
    const del = jest.fn();
    const remove = jest
      .fn()
      .mockResolvedValue({ data: null, error: { message: 'bucket down' } });
    const logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const prisma: any = {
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
    };
    const res = await purgeExpiredFileObjects({
      prisma,
      client: { storage: { from: () => ({ remove }) } },
      logger: logger as any,
      bucket: 'uploads',
    });
    expect(res).toEqual({ scanned: 1, purged: 0, failed: 1 });
    expect(del).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining(PURGE_FAILED_MARKER),
    );
    expect(JSON.stringify(logger.error.mock.calls)).not.toMatch(
      /service_role|eyJ/,
    );

    // Edge Function call site: invoke RESOLVES with { error } -> failure is
    // reported to the caller, never success.
    const invoke = jest
      .fn()
      .mockResolvedValue({ data: null, error: new Error('relay 500') });
    const client: any = {
      auth: {
        admin: {
          generateLink: jest.fn().mockResolvedValue({
            data: { properties: { action_link: 'https://x.test/l' } },
            error: null,
          }),
        },
      },
      functions: { invoke },
    };
    await expect(
      deliverPendingAccountSetup(
        client,
        {
          schema_version: 1,
          normalized_email: 'a@b.test',
          role: 'teacher',
          frontend_url: 'https://portal.example.test',
          expected_resources: [],
          effect_fingerprint: 'fp',
          owner_token: 'ot',
          stage: 'setup_pending',
          auth_user_id: 'auth-1',
          updated_at: NOW.toISOString(),
        },
        't1',
        'service-key',
        // Feature 79 FR-008: the redirect admitter is required; this one
        // admits the configured portal reset page.
        async (target: string) => target,
      ),
    ).rejects.toThrow('relay 500');
    expect(invoke).toHaveBeenCalledTimes(1);

    const reminder = await deliverInvoiceReminder({
      channel: 'sms',
      phones: ['+254700000001'],
      tenantId: 't1',
      invoiceId: 'inv-1',
      dispatchId: 'disp-1',
      relay: {
        functions: {
          invoke: jest
            .fn()
            .mockResolvedValue({ data: null, error: { message: 'x' } }),
        },
      } as any,
    });
    expect(reminder.status).toBe('failed');
  });

  it('BP-GATE-AC-001 Missing or sandbox-only evidence disables only the dependent capability', async () => {
    const rows = [
      decisionRow({
        evidence: [
          {
            kind: 'account_contract',
            digest: 'd1',
            environment: 'sandbox',
            valid_to: LATER,
          },
        ],
      }),
      decisionRow({
        id: 'dec-email',
        catalogue_operation_id: 'communication.email.dispatch',
        provider: 'email_gateway',
        currency: null,
        required_evidence: ['account_contract'],
        evidence: [
          {
            kind: 'account_contract',
            digest: 'd3',
            environment: 'sandbox',
            valid_to: LATER,
          },
        ],
      }),
    ];
    const { service } = decisionsHarness(rows);
    await expect(
      service.assertAdmitted('t1', mpesaReq(), NOW),
    ).rejects.toMatchObject({ code: ErrorCode.PROVIDER_EVIDENCE_STALE });
    await expect(
      service.assertAdmitted(
        't1',
        mpesaReq({
          catalogue_operation_id: 'communication.email.dispatch',
          provider: 'email_gateway',
          currency: null,
        }),
        NOW,
      ),
    ).resolves.toBe('dec-email');
    // Containment for an already initiated effect stays reachable.
    await expect(
      service.evaluate(
        't1',
        mpesaReq({ reconciliation_of_started_effect: true }),
        NOW,
      ),
    ).resolves.toMatchObject({ kind: 'allow', reconciliation_only: true });
  });

  it('BP-BLUEPRINT-0019-R01-AC-001 An unapproved operation is unreachable despite an installed SDK', async () => {
    const { service } = decisionsHarness([decisionRow()]);
    await expect(
      service.assertAdmitted(
        't1',
        mpesaReq({ catalogue_operation_id: 'auth.factor.sms_otp' }),
        NOW,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
    });
    expect(await service.advertised('t1', 'mpesa', NOW)).not.toContain(
      'auth.factor.sms_otp',
    );
  });

  it('BP-BLUEPRINT-0260-R01-AC-001 Sandbox merchant or expired callback contract blocks only that provider', async () => {
    const { service } = decisionsHarness([
      decisionRow({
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
            valid_to: PAST,
          },
        ],
      }),
      decisionRow({
        id: 'dec-card',
        provider: 'card_gateway',
        account_ref: 'acct-1',
      }),
    ]);
    await expect(
      service.evaluate('t1', mpesaReq(), NOW),
    ).resolves.toMatchObject({ kind: 'deny', reason: 'evidence_expired' });
    await expect(
      service.evaluate('t1', mpesaReq({ product_version: 'daraja-v2' }), NOW),
    ).resolves.toMatchObject({ kind: 'deny' });
    await expect(
      service.evaluate(
        't1',
        mpesaReq({ provider: 'card_gateway', account_ref: 'acct-1' }),
        NOW,
      ),
    ).resolves.toMatchObject({ kind: 'allow', decision_id: 'dec-card' });
  });

  it('BP-BLUEPRINT-0289-R02-AC-001 Expired SMS pricing blocks dispatch while email remains usable', async () => {
    const { service } = decisionsHarness([
      decisionRow({
        id: 'dec-sms',
        catalogue_operation_id: 'communication.sms.dispatch',
        provider: 'sms_gateway',
        currency: null,
        required_evidence: ['pricing', 'purpose_approval'],
        evidence: [
          {
            kind: 'pricing',
            digest: 'p',
            environment: 'sandbox',
            valid_to: PAST,
          },
          {
            kind: 'purpose_approval',
            digest: 'a',
            environment: 'sandbox',
            valid_to: LATER,
          },
        ],
        admitted_purposes: ['fee_reminder'],
      }),
      decisionRow({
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
      }),
    ]);
    await expect(
      service.evaluate(
        't1',
        mpesaReq({
          catalogue_operation_id: 'communication.sms.dispatch',
          provider: 'sms_gateway',
          currency: null,
          purpose: 'fee_reminder',
        }),
        NOW,
      ),
    ).resolves.toMatchObject({ kind: 'deny', reason: 'evidence_expired' });
    await expect(
      service.evaluate(
        't1',
        mpesaReq({
          catalogue_operation_id: 'communication.email.dispatch',
          provider: 'email_gateway',
          currency: null,
        }),
        NOW,
      ),
    ).resolves.toMatchObject({ kind: 'allow', decision_id: 'dec-email' });
  });

  it('BP-BLUEPRINT-0343-R01-AC-001 M-Pesa sandbox success cannot enable MTN MoMo or another currency', async () => {
    const { service } = decisionsHarness([decisionRow()]);
    await expect(
      service.evaluate('t1', mpesaReq(), NOW),
    ).resolves.toMatchObject({ kind: 'allow' });
    for (const [over, reason] of [
      [{ provider: 'mtn_momo' }, 'no_decision'],
      [{ currency: 'UGX' }, 'currency_mismatch'],
      [{ account_ref: 'wrong-merchant' }, 'account_mismatch'],
      [
        { catalogue_operation_id: 'finance.refund.mobile_money' },
        'no_decision',
      ],
      [{ environment: 'live' }, 'environment_mismatch'],
    ] as Array<[Partial<ProviderOperationRequest>, string]>) {
      await expect(
        service.evaluate('t1', mpesaReq(over), NOW),
      ).resolves.toMatchObject({ kind: 'deny', reason });
    }
  });

  it('BP-BLUEPRINT-0441-AC-001 A provider named without a current contract stays a candidate', async () => {
    const { service } = decisionsHarness([
      decisionRow({
        id: 'dec-cand',
        provider: 'airtel_money',
        status: 'CANDIDATE',
      }),
    ]);
    expect(await service.status('t1', 'zoom', NOW)).toBe('CANDIDATE');
    expect(await service.advertised('t1', 'zoom', NOW)).toEqual([]);
    expect(await service.status('t1', 'airtel_money', NOW)).toBe('CANDIDATE');
    expect(await service.advertised('t1', 'airtel_money', NOW)).toEqual([]);
    await expect(
      service.assertAdmitted('t1', mpesaReq({ provider: 'zoom' }), NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
    });
  });

  it('BP-BLUEPRINT-0442-AC-001 Changed account, currency, signing key or API version invalidates the decision', async () => {
    for (const change of [
      { account_ref: 'new-shortcode' },
      { currency: 'TZS' },
      { signing_key_ref: 'key-2' },
      { product_version: 'daraja-v3' },
    ]) {
      const rows = [decisionRow()];
      const { service } = decisionsHarness(rows);
      await expect(
        service.invalidateOnChange(
          't1',
          { provider: 'mpesa', ...change },
          'binding_changed',
          NOW,
        ),
      ).resolves.toBe(1);
      expect(rows[0].status).toBe('INVALIDATED');
      await expect(
        service.assertAdmitted('t1', mpesaReq(), NOW),
      ).rejects.toMatchObject({ code: ErrorCode.PROVIDER_EVIDENCE_STALE });
    }
  });

  it('BP-BLUEPRINT-0443-R01-AC-001 A sandbox pass or SDK placeholder cannot produce ENABLED', async () => {
    const live = decisionRow({
      id: 'dec-live',
      environment: 'live',
      status: 'LIVE_APPROVED',
      evidence: [
        {
          kind: 'account_contract',
          digest: 'd1',
          environment: 'live',
          valid_to: LATER,
        },
        {
          kind: 'callback_contract',
          digest: 'd2',
          environment: 'live',
          valid_to: LATER,
        },
      ],
    });
    const sandbox = decisionsHarness([decisionRow()]);
    expect(await sandbox.service.status('t1', 'mpesa', NOW)).not.toBe(
      'ENABLED',
    );
    const noDecision = decisionsHarness([]);
    expect(await noDecision.service.status('t1', 'mpesa', NOW)).toBe(
      'CANDIDATE',
    );
    const liveOnly = decisionsHarness([live]);
    expect(await liveOnly.service.status('t1', 'mpesa', NOW)).not.toBe(
      'ENABLED',
    );
    await expect(
      liveOnly.service.evaluate('t1', mpesaReq({ environment: 'live' }), NOW),
    ).resolves.toMatchObject({
      kind: 'deny',
      reason: 'release_authority_absent',
    });
  });

  it('BP-BLUEPRINT-0448-AC-001 One approved M-Pesa collection leaves other operations denied', async () => {
    const { service } = decisionsHarness([decisionRow()]);
    for (const over of [
      { provider: 'airtel_money' },
      { provider: 'mtn_momo' },
      { provider: 'card_gateway' },
      { catalogue_operation_id: 'finance.payout.mobile_money' },
      { currency: 'TZS' },
    ] as Array<Partial<ProviderOperationRequest>>) {
      await expect(
        service.evaluate('t1', mpesaReq(over), NOW),
      ).resolves.toMatchObject({ kind: 'deny' });
    }
  });
});

// ═════════════════════════════════ FR-011 / FR-012 / US-73.4 row behaviour

describe('FR-011 / FR-012 / US-73.4 retained Edge Functions fail closed', () => {
  afterEach(() => jest.restoreAllMocks());

  const metadata = {
    schema_version: 1 as const,
    normalized_email: 'a@b.test',
    role: 'teacher',
    frontend_url: 'https://portal.example.test',
    expected_resources: [],
    effect_fingerprint: 'fp',
    owner_token: 'ot',
    stage: 'setup_pending' as const,
    auth_user_id: 'auth-1',
    updated_at: NOW.toISOString(),
  };

  it('FR-011 an unadmitted send-invitation-email is never invoked and the attempt fails (retained for retry)', async () => {
    jest.spyOn(edgeRegistry, 'edgeInvocationAdmitted').mockReturnValue(false);
    const generateLink = jest.fn();
    const invoke = jest.fn();
    const client: any = {
      auth: { admin: { generateLink } },
      functions: { invoke },
    };
    await expect(
      deliverPendingAccountSetup(client, metadata, 't1', 'service-key'),
    ).rejects.toThrow(/not admitted/);
    expect(invoke).not.toHaveBeenCalled();
    // Checked before any recovery link is minted: no side effect.
    expect(generateLink).not.toHaveBeenCalled();
  });

  it('FR-011 an unadmitted SMS/WhatsApp relay fails the fee reminder closed', async () => {
    const spy = jest
      .spyOn(edgeRegistry, 'edgeInvocationAdmitted')
      .mockReturnValue(false);
    const invoke = jest.fn();
    for (const channel of ['sms', 'whatsapp']) {
      const out = await deliverInvoiceReminder({
        channel,
        phones: ['+254700000001'],
        tenantId: 't1',
        invoiceId: 'inv-1',
        dispatchId: 'disp-1',
        relay: { functions: { invoke } } as any,
      });
      expect(out.status).toBe('failed');
    }
    expect(invoke).not.toHaveBeenCalled();
    expect(spy).toHaveBeenCalledWith('send-sms', 'backend');
    expect(spy).toHaveBeenCalledWith('send-whatsapp', 'backend');
  });

  it('FR-012 an admitted relay that resolves { error } is reported failed, never sent', async () => {
    const invoke = jest
      .fn()
      .mockResolvedValue({ data: { success: true }, error: { message: 'x' } });
    const out = await deliverInvoiceReminder({
      channel: 'sms',
      phones: ['+254700000001'],
      tenantId: 't1',
      invoiceId: 'inv-1',
      dispatchId: 'disp-1',
      relay: { functions: { invoke } } as any,
    });
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(out.status).toBe('failed');
  });

  it('US-73.4 every backend call site of a RETAINED function is admitted for the backend caller only', () => {
    expect(
      Array.from(edgeRegistry.EDGE_FUNCTION_REGISTRY).length,
    ).toBeGreaterThan(0);
    for (const reg of edgeRegistry.EDGE_FUNCTION_REGISTRY) {
      if (reg.retention !== 'RETAINED') {
        expect(edgeRegistry.edgeInvocationAdmitted(reg.name, 'backend')).toBe(
          false,
        );
        continue;
      }
      expect(edgeRegistry.edgeInvocationAdmitted(reg.name, 'backend')).toBe(
        true,
      );
      for (const site of reg.backend_call_sites) {
        const src = readFileSync(join(BACKEND_ROOT, site), 'utf8');
        expect({
          site,
          guarded: src.includes('edgeInvocationAdmitted('),
        }).toEqual({ site, guarded: true });
      }
    }
  });
});
