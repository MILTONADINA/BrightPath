import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { AssetAccountingPolicyService } from './asset-accounting-policy.service';
import {
  accountingPolicyDigest,
  publishAccountingPolicyVersion,
} from './asset-accounting-policy.helper';
import { valueAsset } from './asset-valuation.helper';
import { AssetAccountingPolicyVersionDto } from './dto/asset-accounting-policy-versions.dto';

/**
 * FR-002 (BP-BLUEPRINT-0750-001): depreciation method, rate and useful life come
 * only from an immutable accounting-policy version in force on the valuation
 * date; a category label is never a valuation input and nothing falls back to
 * a default. The method vocabulary is undecided, so the publish capability is
 * ungranted and valuation still answers POLICY_MISSING with a typed reason.
 * Written for the batch run; not executed by the builder.
 */
const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const OTHER_SCHOOL = '70000000-0000-4000-8000-000000000002';
const ASSET = '30000000-0000-4000-8000-000000000001';
const CATEGORY = '30000000-0000-4000-8000-000000000003';
const ACCOUNTING = '80000000-0000-4000-8000-000000000001';
const ADMIN = '40000000-0000-4000-8000-000000000003';
const leaf = { tenantId: TENANT, leafIds: [SCHOOL] };

function dto(over: Partial<AssetAccountingPolicyVersionDto> = {}) {
  return Object.assign(new AssetAccountingPolicyVersionDto(), {
    intent_id: '50000000-0000-4000-8000-000000000001',
    organizationId: SCHOOL,
    policyRef: 'FIXED-ASSETS-2026',
    method: 'STRAIGHT_LINE',
    rate: '0.200000',
    usefulLifeMonths: 60,
    rounding: 'HALF_UP_2',
    currency: 'ZAR',
    effectiveFrom: '2026-01-01',
    ...over,
  });
}

function publishWorld() {
  const rows: any[] = [];
  const db: any = {
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }) },
    accounting_policy_versions: {
      findFirst: jest.fn(({ where }: any) =>
        Promise.resolve(
          where.intent_id
            ? (rows.find((r) => r.intent_id === where.intent_id) ?? null)
            : (rows.find((r) => r.policy_ref === where.policy_ref) ?? null),
        ),
      ),
      aggregate: jest.fn(() =>
        Promise.resolve({ _max: { version_no: rows.length || null } }),
      ),
      create: jest.fn(({ data }: any) => {
        const row = {
          id: `apv-${rows.length + 1}`,
          created_at: new Date('2026-11-12T00:00:00Z'),
          ...data,
          rate: { toString: () => data.rate },
        };
        rows.push(row);
        return Promise.resolve(row);
      }),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(db)),
  };
  return { db, rows, prisma: db as PrismaService };
}

describe('FR-002 accounting-policy versions are immutable and leaf-scoped', () => {
  it('publish is refused for every caller while the capability has no grant source', async () => {
    const { prisma, db } = publishWorld();
    db.profiles = {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    };
    const service = new AssetAccountingPolicyService(prisma);
    await expect(service.publish(ADMIN, dto())).rejects.toMatchObject({
      response: { code: 'AUTH.ROLE.INSUFFICIENT' },
    });
    expect(db.organizations.findFirst).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('publishes version 1 with its audit row in the same transaction and never updates', async () => {
    const { prisma, db } = publishWorld();
    const out = await publishAccountingPolicyVersion(
      prisma,
      leaf,
      ADMIN,
      dto(),
    );
    expect(out.replayed).toBe(false);
    expect(out.version).toMatchObject({
      version_no: 1,
      method: 'STRAIGHT_LINE',
      rate: '0.200000',
      useful_life_months: 60,
      currency: 'ZAR',
      effective_from: '2026-01-01',
      effective_to: null,
    });
    expect(
      db.accounting_policy_versions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      intent_digest: accountingPolicyDigest(dto()),
    });
    expect(db.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(db.accounting_policy_versions.update).not.toHaveBeenCalled();
    expect(db.accounting_policy_versions.updateMany).not.toHaveBeenCalled();
    expect(db.accounting_policy_versions.delete).not.toHaveBeenCalled();
  });

  it('replays the same intent and refuses a changed body (409)', async () => {
    const { prisma, db } = publishWorld();
    await publishAccountingPolicyVersion(prisma, leaf, ADMIN, dto());
    const again = await publishAccountingPolicyVersion(
      prisma,
      leaf,
      ADMIN,
      dto(),
    );
    expect(again.replayed).toBe(true);
    await expect(
      publishAccountingPolicyVersion(
        prisma,
        leaf,
        ADMIN,
        dto({ rate: '0.250000' }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(db.accounting_policy_versions.create).toHaveBeenCalledTimes(1);
  });

  it('refuses an overlapping window of the same policy (409 ASSET.POLICY.OVERLAP)', async () => {
    const { prisma } = publishWorld();
    await publishAccountingPolicyVersion(prisma, leaf, ADMIN, dto());
    await expect(
      publishAccountingPolicyVersion(
        prisma,
        leaf,
        ADMIN,
        dto({ intent_id: '50000000-0000-4000-8000-000000000002' }),
      ),
    ).rejects.toMatchObject({ response: { code: 'ASSET.POLICY.OVERLAP' } });
  });

  it('refuses a school outside the caller leaf grants (group root is not a leaf)', async () => {
    const { prisma, db } = publishWorld();
    await expect(
      publishAccountingPolicyVersion(
        prisma,
        leaf,
        ADMIN,
        dto({ organizationId: OTHER_SCHOOL }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'ASSET.SCOPE.LEAF_GRANT_REQUIRED' },
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe('FR-002 valuation resolves class policy then accounting version on asOf', () => {
  function valuationWorld(classPolicy: unknown, accounting: unknown) {
    const db: any = {
      assets: {
        findFirst: jest.fn().mockResolvedValue({
          id: ASSET,
          organization_id: SCHOOL,
          asset_category_id: CATEGORY,
        }),
      },
      asset_categories: {
        findFirst: jest.fn().mockResolvedValue({
          asset_class_code: 'ORDINARY_FURNITURE',
          depreciation_rate: '99.99',
        }),
      },
      asset_class_policy_versions: {
        findFirst: jest.fn().mockResolvedValue(classPolicy),
      },
      accounting_policy_versions: {
        findFirst: jest.fn().mockResolvedValue(accounting),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn() },
      $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(db)),
    };
    return db;
  }

  it('answers ACCOUNTING_POLICY_UNAVAILABLE when the class policy links no accounting version', async () => {
    const db = valuationWorld(
      { id: 'cp-1', accounting_policy_version_id: null },
      null,
    );
    const out = await valueAsset(db, leaf, ADMIN, ASSET, '2026-06-01');
    expect(out).toEqual({
      status: 'POLICY_MISSING',
      reason: 'ACCOUNTING_POLICY_UNAVAILABLE',
      asset_id: ASSET,
      as_of: '2026-06-01',
    });
    expect(db.accounting_policy_versions.findFirst).not.toHaveBeenCalled();
  });

  it('answers ACCOUNTING_VERSION_NOT_IN_FORCE when the linked version does not cover asOf', async () => {
    const db = valuationWorld(
      { id: 'cp-1', accounting_policy_version_id: ACCOUNTING },
      null,
    );
    const out = await valueAsset(db, leaf, ADMIN, ASSET, '2026-06-01');
    expect(out).toMatchObject({
      status: 'POLICY_MISSING',
      reason: 'ACCOUNTING_VERSION_NOT_IN_FORCE',
    });
    const where =
      db.accounting_policy_versions.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      id: ACCOUNTING,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      effective_from: { lte: new Date('2026-06-01T00:00:00.000Z') },
    });
  });

  it('never computes a value or falls back to the category rate, even with both versions in force', async () => {
    const db = valuationWorld(
      { id: 'cp-1', accounting_policy_version_id: ACCOUNTING },
      { id: ACCOUNTING },
    );
    const out: any = await valueAsset(db, leaf, ADMIN, ASSET, '2026-06-01');
    expect(out).toMatchObject({
      status: 'POLICY_MISSING',
      reason: 'ACCOUNTING_METHOD_UNDECIDED',
    });
    expect(out.amount).toBeUndefined();
    expect(out.currency).toBeUndefined();
    expect(db.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      school_id: SCHOOL,
      status: 'denied',
    });
  });
});
