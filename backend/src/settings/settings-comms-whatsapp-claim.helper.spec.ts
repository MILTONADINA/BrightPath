// WhatsApp inbound-routing-key hijack: the BACKEND write path.
//
// PRE-FIX (settings-comms.service.ts:143 and :159):
//       ...(data.phone_number_id !== undefined && {
//         phone_number_id: data.phone_number_id,
//       }),
//       phone_number_id: data.phone_number_id || null,
// A client-supplied phone_number_id was persisted with NO uniqueness check and
// NO Meta ownership check, reachable at POST /settings/integrations/whatsapp.
// The only unique index is on tenant_id, so there was no DB backstop either:
// tenant B could claim tenant A's routing key and steal or strand A's inbound
// WhatsApp traffic (whatsapp-webhook/tenant-resolution.ts resolves the owning
// tenant purely from this column, with a legacy tenants.settings JSON fallback).
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { SettingsCommsService } from './settings-comms.service';
import {
  MetaFetch,
  assertMetaOwnership,
  assertRoutingKeyUnclaimed,
  defaultMetaFetch,
  normalizePhone,
  normalizeRoutingKey,
  resolveAccessToken,
  resolveWhatsappRoutingKey,
} from './settings-comms-whatsapp-claim.helper';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';

const TENANT_A = '11111111-1111-1111-1111-111111111111';
const TENANT_B = '22222222-2222-2222-2222-222222222222';
const VICTIM_PHONE_ID = '109876543210987';
const FREE_PHONE_ID = '555000111222333';

type FindFirstArgs = {
  where: Record<string, unknown>;
  select?: Record<string, unknown>;
};

interface Harness {
  service: SettingsCommsService;
  prisma: {
    whatsapp_settings: {
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
  };
  metaFetch: jest.Mock;
  /** Every uniqueness probe issued against whatsapp_settings. */
  claimProbes: () => FindFirstArgs[];
}

function metaOk(id: string) {
  return {
    ok: true,
    status: 200,
    json: () => Promise.resolve({ id }),
  };
}

/**
 * @param opts.ownRow        the calling tenant's existing whatsapp_settings row
 * @param opts.foreignHolder a rival tenant already holding the probed id
 * @param opts.legacyRows    rows returned by the legacy tenants.settings probe
 */
function harness(opts: {
  ownRow?: Record<string, unknown> | null;
  foreignHolder?: { tenant_id: string } | null;
  legacyRows?: unknown;
  legacyThrows?: boolean;
  claimLookupThrows?: boolean;
  meta?: unknown;
}): Harness {
  const probes: FindFirstArgs[] = [];
  const findFirst = jest.fn((args: FindFirstArgs) => {
    // The uniqueness probe is the only one that filters by phone_number_id.
    if ('phone_number_id' in args.where) {
      probes.push(args);
      if (opts.claimLookupThrows) {
        return Promise.reject(new Error('connection reset'));
      }
      return Promise.resolve(opts.foreignHolder ?? null);
    }
    return Promise.resolve(opts.ownRow ?? null);
  });

  const prisma = {
    whatsapp_settings: {
      findFirst,
      create: jest.fn().mockResolvedValue({ id: 'wa-new' }),
      update: jest.fn().mockResolvedValue({ id: 'wa-existing' }),
    },
    $queryRaw: jest.fn(() =>
      opts.legacyThrows
        ? Promise.reject(new Error('statement timeout'))
        : Promise.resolve(opts.legacyRows ?? []),
    ),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(
    (run: (tx: typeof prisma) => Promise<unknown>) => run(prisma),
  );

  const metaFetch = jest.fn(() =>
    Promise.resolve(opts.meta ?? metaOk(FREE_PHONE_ID)),
  );

  const encryption = {
    encryptIfPresent: (v?: string | null) => (v ? `enc:${v}` : null),
    decryptIfPresent: (v?: string | null) =>
      v ? String(v).replace(/^enc:/, '') : null,
  };

  const service = new SettingsCommsService(
    prisma as unknown as PrismaService,
    encryption as unknown as EncryptionService,
    metaFetch as unknown as MetaFetch,
  );

  return { service, prisma, metaFetch, claimProbes: () => probes };
}

function expectNothingPersisted(h: Harness) {
  expect(h.prisma.whatsapp_settings.create).not.toHaveBeenCalled();
  expect(h.prisma.whatsapp_settings.update).not.toHaveBeenCalled();
}

// ===========================================================================
// REGRESSION — every one of these persisted the hijack before the fix.
// ===========================================================================
describe('REGRESSION: WhatsApp routing-key hijack via POST /settings/integrations/whatsapp', () => {
  it('rejects a phone_number_id already claimed by another tenant in whatsapp_settings', async () => {
    const h = harness({ foreignHolder: { tenant_id: TENANT_A } });

    await expect(
      h.service.upsertWhatsappSettings(TENANT_B, {
        provider: 'meta',
        api_key: 'attacker-token',
        phone_number_id: VICTIM_PHONE_ID,
        is_active: true,
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expectNothingPersisted(h);
    // The probe must exclude the caller's own tenant, and nothing else.
    expect(h.claimProbes()).toEqual([
      {
        where: {
          phone_number_id: VICTIM_PHONE_ID,
          tenant_id: { not: TENANT_B },
        },
        select: { tenant_id: true },
      },
    ]);
  });

  it('rejects a phone_number_id held only in the legacy tenants.settings JSON path', async () => {
    const h = harness({ legacyRows: [{ id: TENANT_A }] });

    await expect(
      h.service.upsertWhatsappSettings(TENANT_B, {
        api_key: 'attacker-token',
        phone_number_id: VICTIM_PHONE_ID,
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expectNothingPersisted(h);
    expect(h.prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('rejects a digits-equal variant of a legacy claim (+id vs id)', async () => {
    // whatsapp-webhook compares the legacy JSON value DIGITS-ONLY, so a stored
    // "+109876543210987" is the same routing key as "109876543210987".
    const h = harness({ legacyRows: [{ id: TENANT_A }] });
    const call = h.service.upsertWhatsappSettings(TENANT_B, {
      api_key: 'attacker-token',
      phone_number_id: `+${VICTIM_PHONE_ID}`,
    });
    await expect(call).rejects.toBeInstanceOf(ConflictException);
    // The digits-normalized form is what goes to SQL.
    const params = h.prisma.$queryRaw.mock.calls[0];
    expect(JSON.stringify(params)).toContain(VICTIM_PHONE_ID);
    expectNothingPersisted(h);
  });

  it('rejects a FIRST claim on an unclaimed id the access token does not own', async () => {
    // Uniqueness alone cannot see this: nobody holds the id yet, but the caller
    // does not own it at Meta either.
    const h = harness({
      meta: { ok: false, status: 403, json: () => Promise.resolve({}) },
    });

    await expect(
      h.service.upsertWhatsappSettings(TENANT_B, {
        api_key: 'attacker-token',
        phone_number_id: VICTIM_PHONE_ID,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expectNothingPersisted(h);
  });

  it('rejects when Meta echoes a different phone-number node id', async () => {
    const h = harness({ meta: metaOk('some-other-node') });
    await expect(
      h.service.upsertWhatsappSettings(TENANT_B, {
        api_key: 'attacker-token',
        phone_number_id: VICTIM_PHONE_ID,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expectNothingPersisted(h);
  });

  it('rejects a claim with no access token to verify with (400, not a skip)', async () => {
    const h = harness({ ownRow: { id: 'wa1', api_key_encrypted: null } });
    await expect(
      h.service.upsertWhatsappSettings(TENANT_B, {
        phone_number_id: VICTIM_PHONE_ID,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(h.metaFetch).not.toHaveBeenCalled();
    expectNothingPersisted(h);
  });

  it('a uniqueness-lookup failure is 503 and never reads as "unclaimed"', async () => {
    const h = harness({ claimLookupThrows: true });
    await expect(
      h.service.upsertWhatsappSettings(TENANT_B, {
        api_key: 'attacker-token',
        phone_number_id: VICTIM_PHONE_ID,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(h.metaFetch).not.toHaveBeenCalled();
    expectNothingPersisted(h);
  });

  it('a legacy-lookup failure is 503 and never reads as "unclaimed"', async () => {
    const h = harness({ legacyThrows: true });
    await expect(
      h.service.upsertWhatsappSettings(TENANT_B, {
        api_key: 'attacker-token',
        phone_number_id: VICTIM_PHONE_ID,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expectNothingPersisted(h);
  });

  it('a Meta outage is 503 and nothing is written', async () => {
    const h = harness({
      meta: { ok: false, status: 502, json: () => Promise.resolve({}) },
    });
    await expect(
      h.service.upsertWhatsappSettings(TENANT_B, {
        api_key: 'tok',
        phone_number_id: FREE_PHONE_ID,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expectNothingPersisted(h);
  });

  it('an unreachable Meta endpoint is 503 and nothing is written', async () => {
    const h = harness({});
    h.metaFetch.mockRejectedValue(new Error('ENOTFOUND'));
    await expect(
      h.service.upsertWhatsappSettings(TENANT_B, {
        api_key: 'tok',
        phone_number_id: FREE_PHONE_ID,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expectNothingPersisted(h);
  });

  it('an existing tenant CHANGING its routing key is re-gated', async () => {
    // The pre-fix update branch was the live portal path; a change of key is a
    // new claim and must be checked, not waved through because a row exists.
    const h = harness({
      ownRow: {
        id: 'wa1',
        phone_number_id: 'old-key',
        api_key_encrypted: null,
      },
      foreignHolder: { tenant_id: TENANT_A },
    });
    await expect(
      h.service.upsertWhatsappSettings(TENANT_B, {
        api_key: 'tok',
        phone_number_id: VICTIM_PHONE_ID,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(h.prisma.whatsapp_settings.update).not.toHaveBeenCalled();
  });
});

// ===========================================================================
// PRESERVATION — the legitimate paths must stay exactly as they were.
// ===========================================================================
describe('PRESERVATION: legitimate WhatsApp settings saves are untouched', () => {
  it('PRESERVATION first-claim: an owning token claims a free id and it is persisted', async () => {
    const h = harness({ meta: metaOk(FREE_PHONE_ID) });

    const result = await h.service.upsertWhatsappSettings(TENANT_B, {
      provider: 'meta',
      api_key: 'owner-token',
      phone_number_id: FREE_PHONE_ID,
      business_account_id: 'ba-1',
      is_active: true,
    });

    expect(h.prisma.whatsapp_settings.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT_B,
          phone_number_id: FREE_PHONE_ID,
          api_key_encrypted: 'enc:owner-token',
          business_account_id: 'ba-1',
          is_active: true,
        }),
      }),
    );
    expect(h.metaFetch).toHaveBeenCalledTimes(1);
    expect(h.prisma.$transaction).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({ isolationLevel: 'Serializable' }),
    );
    expect(h.prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(h.claimProbes()).toHaveLength(2);
    // Read-back goes through the safe view, which never echoes the secret.
    expect(result ?? {}).not.toHaveProperty('api_key_encrypted');
  });

  it('PRESERVATION toggle: re-posting the SAME id with a blank token does not touch Meta', async () => {
    // apps/portal WhatsAppIntegrationCard.handleToggle re-posts the stored
    // phone_number_id on every is_active flip, with api_key cleared. Re-gating
    // that would make a routine save depend on a Meta round-trip.
    const h = harness({
      ownRow: {
        id: 'wa1',
        phone_number_id: FREE_PHONE_ID,
        api_key_encrypted: 'enc:owner-token',
      },
    });

    await h.service.upsertWhatsappSettings(TENANT_B, {
      provider: 'meta',
      phone_number_id: FREE_PHONE_ID,
      is_active: false,
    });

    expect(h.prisma.whatsapp_settings.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'wa1', tenant_id: TENANT_B },
        data: expect.objectContaining({
          phone_number_id: FREE_PHONE_ID,
          is_active: false,
        }),
      }),
    );
    expect(h.metaFetch).not.toHaveBeenCalled();
    expect(h.claimProbes()).toHaveLength(0);
  });

  it('serializes a concurrent first claim and rechecks ownership before the winning write', async () => {
    const h = harness({ meta: metaOk(FREE_PHONE_ID) });

    await h.service.upsertWhatsappSettings(TENANT_B, {
      api_key: 'owner-token',
      phone_number_id: FREE_PHONE_ID,
    });

    const lockOrder = h.prisma.$executeRaw.mock.invocationCallOrder[0];
    const probeOrders =
      h.prisma.whatsapp_settings.findFirst.mock.invocationCallOrder;
    const createOrder =
      h.prisma.whatsapp_settings.create.mock.invocationCallOrder[0];
    expect(
      probeOrders.some((order) => order > lockOrder && order < createOrder),
    ).toBe(true);
  });

  it('PRESERVATION rekey: a blank token falls back to the stored secret and succeeds', async () => {
    const h = harness({
      ownRow: {
        id: 'wa1',
        phone_number_id: 'old-key',
        api_key_encrypted: 'enc:owner-token',
      },
      meta: metaOk(FREE_PHONE_ID),
    });

    await h.service.upsertWhatsappSettings(TENANT_B, {
      phone_number_id: FREE_PHONE_ID,
    });

    expect(h.metaFetch).toHaveBeenCalledWith(
      expect.stringContaining(FREE_PHONE_ID),
      {
        headers: { Authorization: 'Bearer owner-token' },
        signal: expect.any(AbortSignal),
      },
    );
    const updateArg = h.prisma.whatsapp_settings.update.mock.calls[0][0];
    expect(updateArg.data.phone_number_id).toBe(FREE_PHONE_ID);
  });

  it('PRESERVATION empty-vs-error: a genuinely empty claim lookup allows the claim', async () => {
    const h = harness({ foreignHolder: null, legacyRows: [] });
    await h.service.upsertWhatsappSettings(TENANT_B, {
      api_key: 'owner-token',
      phone_number_id: FREE_PHONE_ID,
    });
    expect(h.prisma.whatsapp_settings.create).toHaveBeenCalled();
  });

  it('PRESERVATION unrelated-save: omitting phone_number_id runs no gate and leaves the column alone', async () => {
    const h = harness({
      ownRow: { id: 'wa1', phone_number_id: FREE_PHONE_ID },
    });
    await h.service.upsertWhatsappSettings(TENANT_B, { is_active: true });

    const updateArg = h.prisma.whatsapp_settings.update.mock.calls[0][0];
    expect(updateArg.data).not.toHaveProperty('phone_number_id');
    expect(h.metaFetch).not.toHaveBeenCalled();
    expect(h.claimProbes()).toHaveLength(0);
  });

  it('PRESERVATION release: clearing the key stores NULL, not an empty routing key', async () => {
    const h = harness({
      ownRow: { id: 'wa1', phone_number_id: FREE_PHONE_ID },
    });
    await h.service.upsertWhatsappSettings(TENANT_B, { phone_number_id: '  ' });

    const updateArg = h.prisma.whatsapp_settings.update.mock.calls[0][0];
    expect(updateArg.data.phone_number_id).toBeNull();
    expect(h.metaFetch).not.toHaveBeenCalled();
  });

  it('PRESERVATION create-defaults: an empty body still creates the row with null key', async () => {
    const h = harness({});
    await h.service.upsertWhatsappSettings(TENANT_B, {});
    expect(h.prisma.whatsapp_settings.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          provider: 'meta',
          api_key_encrypted: null,
          phone_number_id: null,
          business_account_id: null,
          is_active: false,
        }),
      }),
    );
    expect(h.metaFetch).not.toHaveBeenCalled();
  });

  it('PRESERVATION sms-untouched: the SMS upsert path issues no WhatsApp gate', async () => {
    const h = harness({});
    const prisma = h.prisma as unknown as {
      sms_settings: { findFirst: jest.Mock; create: jest.Mock };
    };
    prisma.sms_settings = {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'sms1' }),
    };
    await h.service.upsertSmsSettings(TENANT_B, { provider: 'twilio' });
    expect(h.metaFetch).not.toHaveBeenCalled();
    expect(h.claimProbes()).toHaveLength(0);
  });

  it('updates an existing SMS settings row only inside the caller tenant', async () => {
    const h = harness({});
    const update = jest.fn().mockResolvedValue({ id: 'sms1' });
    const prisma = h.prisma as unknown as {
      sms_settings: { findFirst: jest.Mock; update: jest.Mock };
    };
    prisma.sms_settings = {
      findFirst: jest.fn().mockResolvedValue({ id: 'sms1' }),
      update,
    };
    await h.service.upsertSmsSettings(TENANT_B, { provider: 'twilio' });
    expect(update.mock.calls[0][0].where).toEqual({
      id: 'sms1',
      tenant_id: TENANT_B,
    });
  });
});

// ===========================================================================
// Unit-level coverage of the gate primitives.
// ===========================================================================
describe('settings-comms-whatsapp-claim.helper primitives', () => {
  const encryption = {
    decryptIfPresent: (v?: string | null) =>
      v ? String(v).replace(/^enc:/, '') : null,
  };

  it('normalizePhone reduces to digits and tolerates non-strings', () => {
    expect(normalizePhone('+1 (555) 000-1')).toBe('15550001');
    expect(normalizePhone(null)).toBe('');
    expect(normalizePhone(42)).toBe('');
  });

  it('normalizeRoutingKey trims and maps blank to null', () => {
    expect(normalizeRoutingKey(' abc ')).toBe('abc');
    expect(normalizeRoutingKey('   ')).toBeNull();
    expect(normalizeRoutingKey(undefined)).toBeNull();
    expect(normalizeRoutingKey(null)).toBeNull();
  });

  it('resolveAccessToken prefers the fresh token, then the stored secret', () => {
    expect(resolveAccessToken(encryption, ' fresh ', 'enc:stored')).toBe(
      'fresh',
    );
    expect(resolveAccessToken(encryption, '  ', 'enc:stored')).toBe('stored');
    expect(resolveAccessToken(encryption, undefined, null)).toBe('');
  });

  it('resolveAccessToken yields "" when the stored secret cannot be decrypted', () => {
    const broken = {
      decryptIfPresent: () => {
        throw new Error('bad key');
      },
    };
    expect(resolveAccessToken(broken, undefined, 'enc:corrupt')).toBe('');
  });

  it('assertRoutingKeyUnclaimed skips the legacy probe for a digitless id', async () => {
    const prisma = {
      whatsapp_settings: { findFirst: jest.fn().mockResolvedValue(null) },
      $queryRaw: jest.fn(),
    } as unknown as PrismaService;
    await assertRoutingKeyUnclaimed(prisma, {
      tenantId: TENANT_B,
      phoneNumberId: 'no-digits-here',
    });
    expect(
      (prisma as unknown as { $queryRaw: jest.Mock }).$queryRaw,
    ).not.toHaveBeenCalled();
  });

  it('assertRoutingKeyUnclaimed tolerates a non-array legacy result', async () => {
    const prisma = {
      whatsapp_settings: { findFirst: jest.fn().mockResolvedValue(null) },
      $queryRaw: jest.fn().mockResolvedValue(null),
    } as unknown as PrismaService;
    await expect(
      assertRoutingKeyUnclaimed(prisma, {
        tenantId: TENANT_B,
        phoneNumberId: VICTIM_PHONE_ID,
      }),
    ).resolves.toBeUndefined();
  });

  it('assertMetaOwnership treats an unparseable body as not-owned', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.reject(new Error('not json')),
    }) as unknown as MetaFetch;
    await expect(
      assertMetaOwnership(
        { phoneNumberId: VICTIM_PHONE_ID, accessToken: 'tok' },
        fetchImpl,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('assertMetaOwnership accepts a numerically-typed echoed id', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ id: Number(VICTIM_PHONE_ID) }),
    }) as unknown as MetaFetch;
    await expect(
      assertMetaOwnership(
        { phoneNumberId: VICTIM_PHONE_ID, accessToken: 'tok' },
        fetchImpl,
      ),
    ).resolves.toBeUndefined();
  });

  it('assertMetaOwnership rejects an object-typed echoed id instead of coercing it', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ id: { nested: VICTIM_PHONE_ID } }),
    }) as unknown as MetaFetch;
    await expect(
      assertMetaOwnership(
        { phoneNumberId: VICTIM_PHONE_ID, accessToken: 'tok' },
        fetchImpl,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('resolveWhatsappRoutingKey falls back to global fetch when no impl is injected', async () => {
    const prisma = {
      whatsapp_settings: { findFirst: jest.fn().mockResolvedValue(null) },
      $queryRaw: jest.fn().mockResolvedValue([]),
    } as unknown as PrismaService;
    const original = globalThis.fetch;
    const spy = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ id: FREE_PHONE_ID }),
    });
    (globalThis as { fetch: unknown }).fetch = spy;
    try {
      await expect(
        resolveWhatsappRoutingKey(prisma, encryption, {
          tenantId: TENANT_B,
          submitted: FREE_PHONE_ID,
          submittedApiKey: 'owner-token',
          existingRoutingKey: null,
          existingApiKeyEncrypted: null,
        }),
      ).resolves.toBe(FREE_PHONE_ID);
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      (globalThis as { fetch: unknown }).fetch = original;
    }
  });

  it('assertMetaOwnership treats a missing response object as an outage', async () => {
    const fetchImpl = jest
      .fn()
      .mockResolvedValue(undefined) as unknown as MetaFetch;
    await expect(
      assertMetaOwnership(
        { phoneNumberId: VICTIM_PHONE_ID, accessToken: 'tok' },
        fetchImpl,
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('resolveWhatsappRoutingKey returns undefined for an unsubmitted field', async () => {
    const prisma = {} as unknown as PrismaService;
    await expect(
      resolveWhatsappRoutingKey(prisma, encryption, {
        tenantId: TENANT_B,
        submitted: undefined,
        submittedApiKey: undefined,
        existingRoutingKey: FREE_PHONE_ID,
        existingApiKeyEncrypted: null,
      }),
    ).resolves.toBeUndefined();
  });

  it('defaultMetaFetch delegates to global fetch', async () => {
    const original = globalThis.fetch;
    const spy = jest.fn().mockResolvedValue({ ok: true, status: 200 });
    (globalThis as { fetch: unknown }).fetch = spy;
    try {
      await defaultMetaFetch('https://example.test/x', { headers: {} });
      expect(spy).toHaveBeenCalledWith('https://example.test/x', {
        headers: {},
      });
    } finally {
      (globalThis as { fetch: unknown }).fetch = original;
    }
  });
});
