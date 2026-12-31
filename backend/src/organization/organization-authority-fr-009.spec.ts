/**
 * FR-009 (BP-BLUEPRINT-0501-001): network reporting, assignment, transfer,
 * communication and merchant ownership are authorized separately; a group-root
 * administrator with no leaf grant sees only explicitly authorized scopes and
 * currencies. Written per the owner order of 2026-11-10; not yet run.
 */
import { overrideInstitutionAuthorityForTest } from './organization-authority.spec-fixture';
import { Prisma } from '@prisma/client';
import {
  INSTITUTION_AUTHORITY_OPERATIONS as OPS,
  assertLeafAuthority,
} from '../common/capabilities/institution-model-authority.capabilities';
import { OrganizationNetworkReportsService } from './organization-network-reports.service';
import { OrganizationMerchantBindingsService } from './organization-merchant-bindings.service';
import {
  FOREIGN_LEAF,
  GROUP_ROOT,
  LEAF_A,
  LEAF_B,
  TENANT,
  createAuthorityPrisma,
  grantRole,
  statusOf,
} from './organization-authority.spec-fixture';

const ADMIN = '10000000-0000-4000-8000-000000000001';
const actor = { tenantId: TENANT, userId: ADMIN, secondFactorVerified: true };

describe('FR-009 separately authorized network reporting', () => {
  let restore: (() => void) | undefined;
  afterEach(() => restore?.());

  it('a role label alone admits no authority operation', async () => {
    const prisma = createAuthorityPrisma();
    for (const role of ['admin', 'org_admin', 'owner', 'principal'])
      grantRole(prisma, ADMIN, LEAF_A, role);
    for (const op of Object.values(OPS))
      expect(
        await statusOf(assertLeafAuthority(prisma, actor, LEAF_A, op)),
      ).toEqual({
        status: 403,
        code: 'INSTITUTION_AUTHORITY.CAPABILITY.DENIED',
      });
  });

  it('gives a group-root administrator with no leaf grant no operational row', async () => {
    restore = overrideInstitutionAuthorityForTest({
      [OPS.NETWORK_REPORT_READ]: ['org_admin'],
    });
    const prisma = createAuthorityPrisma();
    grantRole(prisma, ADMIN, GROUP_ROOT, 'org_admin');
    grantRole(prisma, ADMIN, null, 'org_admin');
    const result = await new OrganizationNetworkReportsService(prisma).report(
      actor,
      {},
    );
    expect(result.data).toEqual([]);
    expect(result.meta.total).toBe(0);
    expect(prisma.invoices.groupBy).not.toHaveBeenCalled();
  });

  it('reports only the explicitly granted leaf, per currency, never summed across currencies', async () => {
    restore = overrideInstitutionAuthorityForTest({
      [OPS.NETWORK_REPORT_READ]: ['org_admin'],
    });
    const prisma = createAuthorityPrisma();
    grantRole(prisma, ADMIN, LEAF_A, 'org_admin');
    grantRole(prisma, ADMIN, FOREIGN_LEAF, 'org_admin', TENANT);
    prisma.invoices.groupBy.mockResolvedValue([
      {
        organization_id: LEAF_A,
        currency: 'KES',
        status: 'paid',
        _count: { _all: 2 },
        _sum: {
          total_amount: new Prisma.Decimal('100.10'),
          amount_paid: new Prisma.Decimal('100.10'),
        },
      },
      {
        organization_id: LEAF_A,
        currency: 'UGX',
        status: 'paid',
        _count: { _all: 1 },
        _sum: { total_amount: new Prisma.Decimal('5000'), amount_paid: null },
      },
    ]);
    const result = await new OrganizationNetworkReportsService(prisma).report(
      actor,
      {},
    );
    expect(result.data.map((leaf) => leaf.organization_id)).toEqual([LEAF_A]);
    expect(result.data[0].lines).toEqual([
      {
        currency: 'KES',
        status: 'paid',
        invoice_count: 2,
        total_amount: '100.10',
        amount_paid: '100.10',
      },
      {
        currency: 'UGX',
        status: 'paid',
        invoice_count: 1,
        total_amount: '5000.00',
        amount_paid: '0.00',
      },
    ]);
    const where = prisma.invoices.groupBy.mock.calls[0][0].where;
    expect(where).toEqual({
      tenant_id: TENANT,
      organization_id: { in: [LEAF_A] },
      deleted_at: null,
    });
    expect(result.not_shown).toBe(
      'Not shown: leaves you are not authorized for',
    );
  });

  it('answers a request for an unauthorized leaf with no rows rather than a leak', async () => {
    restore = overrideInstitutionAuthorityForTest({
      [OPS.NETWORK_REPORT_READ]: ['org_admin'],
    });
    const prisma = createAuthorityPrisma();
    grantRole(prisma, ADMIN, LEAF_A, 'org_admin');
    const result = await new OrganizationNetworkReportsService(prisma).report(
      actor,
      { organization_id: LEAF_B },
    );
    expect(result.data).toEqual([]);
  });

  it('keeps the report grant separate from the merchant read grant', async () => {
    restore = overrideInstitutionAuthorityForTest({
      [OPS.NETWORK_REPORT_READ]: ['org_admin'],
    });
    const prisma = createAuthorityPrisma();
    grantRole(prisma, ADMIN, LEAF_A, 'org_admin');
    prisma.merchant_bindings.rows.push({
      id: 'm1',
      tenant_id: TENANT,
      organization_id: LEAF_A,
      merchant_owner_ref: 'owner-1234',
      merchant_account_ref: 'acct-5678',
    });
    const merchants = await new OrganizationMerchantBindingsService(
      prisma,
    ).list(actor, {});
    expect(merchants.data).toEqual([]);
  });
});
