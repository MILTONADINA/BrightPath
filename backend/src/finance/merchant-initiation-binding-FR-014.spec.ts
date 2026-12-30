import {
  merchantIdentityMetadata,
  recheckSchoolFeeMerchantBinding,
  resolveSchoolFeeMerchantBinding,
  SCHOOL_FEE_PROVIDER_OPERATIONS,
  storedMerchantIdentity,
} from './merchant-initiation-binding.guard';
import { merchantBindingDigest } from '../organization/organization-merchant-binding.helper';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-014 (BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001): payment initiation is
 * bound to the exact verified merchant identity and school; a group label,
 * another leaf/account, a revoked binding or an ambiguous candidate set deny;
 * an existing indeterminate effect keeps its original merchant identity.
 */

const TENANT = '00000000-0000-4000-8000-000000000001';
const LEAF = '00000000-0000-4000-8000-0000000000aa';
const OTHER_LEAF = '00000000-0000-4000-8000-0000000000bb';
const GROUP = '00000000-0000-4000-8000-0000000000cc';
const BINDING = '00000000-0000-4000-8000-0000000000dd';
const AT = new Date('2026-11-12T10:00:00Z');
const OP = SCHOOL_FEE_PROVIDER_OPERATIONS.mpesa;

function bindingRow(overrides: Record<string, unknown> = {}) {
  const base = {
    id: BINDING,
    organization_id: LEAF,
    provider_operation_id: OP,
    environment: 'sandbox',
    merchant_owner_ref: 'owner-ref-0001',
    merchant_account_ref: '174379',
  };
  const merged = { ...base, ...overrides } as typeof base;
  return {
    ...merged,
    state: 'active',
    binding_digest: merchantBindingDigest({
      binding_id: merged.id,
      organization_id: merged.organization_id,
      provider_operation_id: merged.provider_operation_id,
      environment: merged.environment,
      merchant_owner_ref: merged.merchant_owner_ref,
      merchant_account_ref: merged.merchant_account_ref,
    }),
    proposed_by: 'maker',
    approved_by: 'checker',
    effective_from: new Date('2026-11-01T00:00:00Z'),
    effective_to: null,
    revoked_at: null,
    intent_id: 'i1',
    approval_intent_id: 'i2',
    revocation_intent_id: null,
    created_at: new Date('2026-11-01T00:00:00Z'),
    ...overrides,
  };
}

function makeDb(opts: {
  leafType?: string | null;
  candidates?: Array<Record<string, unknown>>;
  row?: Record<string, unknown> | null;
}) {
  const row = opts.row === undefined ? bindingRow() : opts.row;
  const candidates = opts.candidates ?? (row ? [row] : []);
  return {
    organizations: {
      findFirst: jest.fn(async ({ where }: { where: { id: string } }) =>
        opts.leafType === null || where.id === GROUP ? null : { id: where.id },
      ),
    },
    merchant_bindings: {
      findMany: jest.fn(async () =>
        candidates.map((c) => ({
          id: c.id,
          merchant_account_ref: c.merchant_account_ref,
        })),
      ),
      findFirst: jest.fn(
        async ({
          where,
        }: {
          where: { id: string; organization_id: string };
        }) =>
          row &&
          row.id === where.id &&
          row.organization_id === where.organization_id
            ? row
            : null,
      ),
    },
  };
}

const mpesaConfig = { is_sandbox: true, business_shortcode: '174379' };

async function expectDenied(promise: Promise<unknown>) {
  await expect(promise).rejects.toMatchObject({
    code: ErrorCode.MERCHANT_BINDING_INITIATION_DENIED,
  });
}

describe('FR-014 merchant-bound school-fee payment initiation', () => {
  it('denies a group label (non-leaf organization)', async () => {
    const db = makeDb({ row: bindingRow({ organization_id: GROUP }) });
    await expectDenied(
      resolveSchoolFeeMerchantBinding(
        db as never,
        {
          tenantId: TENANT,
          organizationId: GROUP,
          gateway: 'mpesa',
          config: mpesaConfig,
        },
        AT,
      ),
    );
  });

  it('denies when the school leaf is absent from the server context', async () => {
    const db = makeDb({});
    await expectDenied(
      resolveSchoolFeeMerchantBinding(
        db as never,
        {
          tenantId: TENANT,
          organizationId: null,
          gateway: 'mpesa',
          config: mpesaConfig,
        },
        AT,
      ),
    );
    expect(db.merchant_bindings.findMany).not.toHaveBeenCalled();
  });

  it('denies another leaf: the only binding belongs to a different school', async () => {
    const db = makeDb({
      candidates: [],
      row: bindingRow({ organization_id: OTHER_LEAF }),
    });
    await expectDenied(
      resolveSchoolFeeMerchantBinding(
        db as never,
        {
          tenantId: TENANT,
          organizationId: LEAF,
          gateway: 'mpesa',
          config: mpesaConfig,
        },
        AT,
      ),
    );
    const where = db.merchant_bindings.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: TENANT,
      organization_id: LEAF,
      provider_operation_id: OP,
    });
  });

  it('denies another account: the configured shortcode differs from the bound account', async () => {
    const db = makeDb({});
    await expectDenied(
      resolveSchoolFeeMerchantBinding(
        db as never,
        {
          tenantId: TENANT,
          organizationId: LEAF,
          gateway: 'mpesa',
          config: { ...mpesaConfig, business_shortcode: '999999' },
        },
        AT,
      ),
    );
  });

  it('denies a revoked binding', async () => {
    const revoked = bindingRow({
      state: 'revoked',
      revoked_at: new Date('2026-11-10T00:00:00Z'),
    });
    const db = makeDb({ row: revoked, candidates: [revoked] });
    await expectDenied(
      resolveSchoolFeeMerchantBinding(
        db as never,
        {
          tenantId: TENANT,
          organizationId: LEAF,
          gateway: 'mpesa',
          config: mpesaConfig,
        },
        AT,
      ),
    );
  });

  it('denies a revocation that races the preflight inside the effect transaction', async () => {
    const identity = await resolveSchoolFeeMerchantBinding(
      makeDb({}) as never,
      {
        tenantId: TENANT,
        organizationId: LEAF,
        gateway: 'mpesa',
        config: mpesaConfig,
      },
      AT,
    );
    const revokedDb = makeDb({
      row: bindingRow({ state: 'revoked', revoked_at: AT }),
    });
    await expectDenied(
      recheckSchoolFeeMerchantBinding(
        revokedDb as never,
        TENANT,
        LEAF,
        identity,
        AT,
      ),
    );
    await expectDenied(
      recheckSchoolFeeMerchantBinding(
        makeDb({}) as never,
        TENANT,
        OTHER_LEAF,
        identity,
        AT,
      ),
    );
  });

  it('denies two candidate bindings for the same leaf, operation and environment', async () => {
    const second = bindingRow({ id: '00000000-0000-4000-8000-0000000000ee' });
    const db = makeDb({ candidates: [bindingRow(), second] });
    await expectDenied(
      resolveSchoolFeeMerchantBinding(
        db as never,
        {
          tenantId: TENANT,
          organizationId: LEAF,
          gateway: 'mpesa',
          config: mpesaConfig,
        },
        AT,
      ),
    );
    expect(db.merchant_bindings.findFirst).not.toHaveBeenCalled();
  });

  it('denies when the gateway environment is unknown', async () => {
    await expectDenied(
      resolveSchoolFeeMerchantBinding(
        makeDb({}) as never,
        {
          tenantId: TENANT,
          organizationId: LEAF,
          gateway: 'mpesa',
          config: { business_shortcode: '174379' },
        },
        AT,
      ),
    );
  });

  it('allows the verified binding and stores its identity on the effect metadata', async () => {
    const db = makeDb({});
    const identity = await resolveSchoolFeeMerchantBinding(
      db as never,
      {
        tenantId: TENANT,
        organizationId: LEAF,
        gateway: 'mpesa',
        config: mpesaConfig,
      },
      AT,
    );
    expect(identity).toMatchObject({
      binding_id: BINDING,
      organization_id: LEAF,
      provider_operation_id: OP,
      environment: 'sandbox',
      merchant_account_ref: '174379',
    });
    const metadata = merchantIdentityMetadata(identity);
    expect(metadata).toEqual({ merchant_identity: { ...identity } });
    expect(storedMerchantIdentity(metadata)).toEqual(identity);
  });

  it('keeps the original identity of an existing indeterminate effect after revocation', async () => {
    const identity = await resolveSchoolFeeMerchantBinding(
      makeDb({}) as never,
      {
        tenantId: TENANT,
        organizationId: LEAF,
        gateway: 'mpesa',
        config: mpesaConfig,
      },
      AT,
    );
    const effectMetadata = {
      provider_outcome: 'unknown',
      ...merchantIdentityMetadata(identity),
    };
    // The binding is later revoked and a new one approved; reconciliation of
    // the in-flight effect never re-resolves against the current binding.
    const reconciled = storedMerchantIdentity(effectMetadata);
    expect(reconciled).toEqual(identity);
    expect(Object.isFrozen(reconciled)).toBe(true);
    expect(storedMerchantIdentity({ provider_outcome: 'unknown' })).toBeNull();
  });
});
