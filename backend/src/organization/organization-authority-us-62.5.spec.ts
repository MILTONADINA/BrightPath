/**
 * US-62.5: network, assignment, communication and merchant authority are
 * separate. Independent test from the spec: a group-root administrator with
 * no leaf grant asks for network reports, merchant accounts and a
 * communication audience, and only explicitly authorized scopes and
 * currencies appear. Gherkin: BP-BLUEPRINT-0501-AC-001,
 * -ASSIGNMENT-AC-001, -COMMUNICATION-COMPOSE-AC-001,
 * -MERCHANT-CONFIGURE-AC-001, -FRESH013-AC-002. Not yet run.
 */
import { overrideInstitutionAuthorityForTest } from './organization-authority.spec-fixture';
import { INSTITUTION_AUTHORITY_OPERATIONS as OPS } from '../common/capabilities/institution-model-authority.capabilities';
import { OrganizationNetworkReportsService } from './organization-network-reports.service';
import { OrganizationMerchantBindingsService } from './organization-merchant-bindings.service';
import { OrganizationCommunicationCompositionsService } from './organization-communication-compositions.service';
import { OrganizationStaffAssignmentsService } from './organization-staff-assignments.service';
import {
  GROUP_ROOT,
  LEAF_A,
  LEAF_B,
  TENANT,
  assignment,
  createAuthorityPrisma,
  grantRole,
  statusOf,
} from './organization-authority.spec-fixture';

const GROUP_ADMIN = '60000000-0000-4000-8000-000000000001';
const groupAdmin = {
  tenantId: TENANT,
  userId: GROUP_ADMIN,
  secondFactorVerified: true,
};

function services(prisma: any) {
  const sandbox = { send: jest.fn(() => ({ receiptRef: 'sandbox:x' })) };
  return {
    reports: new OrganizationNetworkReportsService(prisma),
    merchants: new OrganizationMerchantBindingsService(prisma),
    comms: new OrganizationCommunicationCompositionsService(
      prisma,
      sandbox as any,
    ),
    assignments: new OrganizationStaffAssignmentsService(prisma),
    sandbox,
  };
}

describe('US-62.5 separate network, assignment, communication and merchant authority', () => {
  let restore: (() => void) | undefined;
  beforeEach(() => {
    restore = overrideInstitutionAuthorityForTest(
      {
        [OPS.NETWORK_REPORT_READ]: ['org_admin'],
        [OPS.MERCHANT_BINDING_READ]: ['org_admin'],
        [OPS.MERCHANT_BINDING_PROPOSE]: ['org_admin'],
        [OPS.COMMUNICATION_COMPOSE]: ['org_admin'],
        [OPS.STAFF_ASSIGNMENT_READ]: ['org_admin'],
      },
      ['sandbox.collect'],
    );
  });
  afterEach(() => restore?.());

  it('a group-root admin without a leaf grant sees no report row, merchant account or audience', async () => {
    const prisma = createAuthorityPrisma();
    grantRole(prisma, GROUP_ADMIN, GROUP_ROOT, 'org_admin');
    grantRole(prisma, GROUP_ADMIN, null, 'org_admin');
    prisma.merchant_bindings.rows.push({
      id: 'm',
      tenant_id: TENANT,
      organization_id: LEAF_A,
      merchant_owner_ref: 'o',
      merchant_account_ref: 'a',
    });
    const s = services(prisma);
    expect((await s.reports.report(groupAdmin, {})).data).toEqual([]);
    expect((await s.merchants.list(groupAdmin, {})).data).toEqual([]);
    const compose = {
      organization_id: LEAF_A,
      intent_id: '60000000-0000-4000-8000-0000000000aa',
      purpose_id: 'p',
      channel: 'sms',
      content_version: 1,
      body: 'b',
    };
    expect((await statusOf(s.comms.compose(groupAdmin, compose))).status).toBe(
      403,
    );
    expect(
      (
        await statusOf(
          s.assignments.list(groupAdmin, { organization_id: LEAF_A }),
        )
      ).status,
    ).toBe(403);
  });

  it('with one explicit leaf grant only that leaf appears, never the other', async () => {
    const prisma = createAuthorityPrisma();
    grantRole(prisma, GROUP_ADMIN, LEAF_A, 'org_admin');
    prisma.merchant_bindings.rows.push(
      {
        id: 'ma',
        tenant_id: TENANT,
        organization_id: LEAF_A,
        merchant_owner_ref: 'owner-a',
        merchant_account_ref: 'acct-a',
      },
      {
        id: 'mb',
        tenant_id: TENANT,
        organization_id: LEAF_B,
        merchant_owner_ref: 'owner-b',
        merchant_account_ref: 'acct-b',
      },
    );
    const s = services(prisma);
    expect(
      (await s.reports.report(groupAdmin, {})).data.map(
        (r) => r.organization_id,
      ),
    ).toEqual([LEAF_A]);
    expect(
      (await s.merchants.list(groupAdmin, {})).data.map(
        (r) => r.organization_id,
      ),
    ).toEqual([LEAF_A]);
  });

  it('a staff assignment or network label cannot authorize a merchant binding', async () => {
    const prisma = createAuthorityPrisma();
    const STAFF = '60000000-0000-4000-8000-000000000002';
    assignment(prisma, {
      organization_id: LEAF_A,
      staff_user_id: STAFF,
      operation_id: OPS.COMMUNICATION_COMPOSE,
      effective_from: new Date('2026-01-01'),
    });
    grantRole(prisma, STAFF, GROUP_ROOT, 'org_admin');
    const s = services(prisma);
    const res = await statusOf(
      s.merchants.propose(
        { tenantId: TENANT, userId: STAFF, secondFactorVerified: true },
        {
          organization_id: LEAF_A,
          intent_id: '60000000-0000-4000-8000-0000000000bb',
          provider_operation_id: 'sandbox.collect',
          environment: 'sandbox',
          merchant_owner_ref: 'owner-1',
          merchant_account_ref: 'acct-1',
        },
      ),
    );
    expect(res.status).toBe(403);
  });

  it('composition never reaches the provider; only dispatch does, and it is a separate grant', async () => {
    const prisma = createAuthorityPrisma();
    const AUTHOR = '60000000-0000-4000-8000-000000000003';
    grantRole(prisma, AUTHOR, LEAF_A, 'org_admin');
    assignment(prisma, {
      organization_id: LEAF_A,
      staff_user_id: AUTHOR,
      operation_id: OPS.COMMUNICATION_COMPOSE,
      effective_from: new Date('2026-01-01'),
    });
    const s = services(prisma);
    const row = await s.comms.compose(
      { tenantId: TENANT, userId: AUTHOR, secondFactorVerified: true },
      {
        organization_id: LEAF_A,
        intent_id: '60000000-0000-4000-8000-0000000000cc',
        purpose_id: 'p',
        channel: 'sms',
        content_version: 1,
        body: 'b',
      },
    );
    expect(s.sandbox.send).not.toHaveBeenCalled();
    const res = await statusOf(
      s.comms.dispatch(
        { tenantId: TENANT, userId: AUTHOR, secondFactorVerified: true },
        row.id,
        {
          organization_id: LEAF_A,
          intent_id: '60000000-0000-4000-8000-0000000000dd',
        },
      ),
    );
    expect(res.status).toBe(403);
  });
});
