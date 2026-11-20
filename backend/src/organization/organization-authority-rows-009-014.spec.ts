// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Spec: features/feature-62-institution-model.md FR-009, FR-010, FR-011, FR-013, FR-014
// (FR-012 lives in institution-model-rows-012.spec.ts).
import { Prisma } from '@prisma/client';
import {
  INSTITUTION_AUTHORITY_OPERATIONS as OPS,
  assertCurrentAssignment,
  isAuthorityGranted,
  overrideInstitutionAuthorityForTest,
} from '../common/capabilities/institution-model-authority.capabilities';
import { OrganizationNetworkReportsService } from './organization-network-reports.service';
import { OrganizationMerchantBindingsService } from './organization-merchant-bindings.service';
import { OrganizationStaffAssignmentsService } from './organization-staff-assignments.service';
import { OrganizationCommunicationCompositionsService } from './organization-communication-compositions.service';
import {
  assertPaymentInitiationBinding,
  reconciliationMerchantIdentity,
} from './organization-merchant-binding.helper';
import {
  FOREIGN_LEAF,
  GROUP_ROOT,
  LEAF_A,
  LEAF_B,
  LEAF_C,
  TENANT,
  assignment,
  createAuthorityPrisma,
  grantRole,
  statusOf,
} from './organization-authority.spec-fixture';

const U = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ADMIN = U(1);
const STAFF = U(2);
const DISPATCHER = U(3);
const MAKER = U(4);
const APPROVER = U(5);
const as = (userId: string) => ({ tenantId: TENANT, userId });

describe('feature 62 authority rows FR-009 FR-010 FR-011 FR-013 FR-014', () => {
  let restore: (() => void) | undefined;
  afterEach(() => restore?.());

  it('BP-BLUEPRINT-0501-001 FR-009: report, assignment, communication and merchant grants are separate and a group-root admin sees only the explicitly granted leaf', async () => {
    restore = overrideInstitutionAuthorityForTest({
      [OPS.NETWORK_REPORT_READ]: ['org_admin'],
      [OPS.MERCHANT_BINDING_READ]: ['bursar'],
    });
    // Holding the report grant says nothing about any other operation.
    const others = Object.values(OPS).filter(
      (op) =>
        op !== OPS.NETWORK_REPORT_READ && op !== OPS.MERCHANT_BINDING_READ,
    );
    for (const op of others)
      expect(isAuthorityGranted(op, ['org_admin', 'bursar'])).toBe(false);
    expect(isAuthorityGranted(OPS.NETWORK_REPORT_READ, ['bursar'])).toBe(false);
    expect(isAuthorityGranted(OPS.MERCHANT_BINDING_READ, ['org_admin'])).toBe(
      false,
    );

    const prisma = createAuthorityPrisma();
    grantRole(prisma, ADMIN, GROUP_ROOT, 'org_admin');
    grantRole(prisma, ADMIN, null, 'org_admin');
    grantRole(prisma, ADMIN, LEAF_A, 'org_admin');
    grantRole(
      prisma,
      ADMIN,
      FOREIGN_LEAF,
      'org_admin',
      '00000000-0000-4000-8000-000000000002',
    );
    prisma.invoices.groupBy.mockResolvedValue([
      {
        organization_id: LEAF_A,
        currency: 'GHS',
        status: 'paid',
        _count: { _all: 1 },
        _sum: {
          total_amount: new Prisma.Decimal('10'),
          amount_paid: new Prisma.Decimal('10'),
        },
      },
    ]);
    const report = await new OrganizationNetworkReportsService(prisma).report(
      as(ADMIN),
      {},
    );
    expect(report.data.map((l) => l.organization_id)).toEqual([LEAF_A]);
    expect(prisma.invoices.groupBy.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
      organization_id: { in: [LEAF_A] },
      deleted_at: null,
    });
    // The org_admin report grant exposes no merchant account of any leaf.
    prisma.merchant_bindings.rows.push({
      id: 'm',
      tenant_id: TENANT,
      organization_id: LEAF_A,
      merchant_owner_ref: 'owner-1234',
      merchant_account_ref: 'acct-5678',
    });
    expect(
      (
        await new OrganizationMerchantBindingsService(prisma).list(
          as(ADMIN),
          {},
        )
      ).data,
    ).toEqual([]);
  });

  it('BP-BLUEPRINT-0501-ASSIGNMENT-001 FR-010: an assignment is one effective-dated transition; with A revoked and B current only B permits its exact operation, never C', async () => {
    restore = overrideInstitutionAuthorityForTest({
      [OPS.STAFF_ASSIGNMENT_CREATE]: ['principal'],
      [OPS.STAFF_ASSIGNMENT_REVOKE]: ['principal'],
      [OPS.COMMUNICATION_COMPOSE]: ['teacher'],
    });
    const prisma = createAuthorityPrisma();
    grantRole(prisma, ADMIN, LEAF_A, 'principal');
    grantRole(prisma, ADMIN, LEAF_B, 'principal');
    prisma.staff.rows.push({
      id: 's',
      tenant_id: TENANT,
      organization_id: GROUP_ROOT,
      user_id: STAFF,
    });
    const service = new OrganizationStaffAssignmentsService(prisma);
    const body = (leaf: string, n: number) => ({
      organization_id: leaf,
      intent_id: U(100 + n),
      staff_user_id: STAFF,
      operation_id: OPS.COMMUNICATION_COMPOSE,
      effective_from: '2026-01-01T00:00:00Z',
    });
    const a = await service.create(as(ADMIN), body(LEAF_A, 1));
    await service.create(as(ADMIN), body(LEAF_B, 2));
    await service.revoke(as(ADMIN), a.id, {
      organization_id: LEAF_A,
      intent_id: U(103),
      reason: 'moved',
    });
    expect(prisma.audit_logs.rows.map((r: any) => r.action)).toEqual([
      'staff_assignment.created',
      'staff_assignment.created',
      'staff_assignment.revoked',
    ]);
    const at = new Date('2026-06-01');
    const check = (leaf: string, op: string) =>
      statusOf(
        assertCurrentAssignment(prisma, as(STAFF), leaf, op as never, at),
      );
    expect((await check(LEAF_A, OPS.COMMUNICATION_COMPOSE)).status).toBe(403);
    expect((await check(LEAF_B, OPS.COMMUNICATION_COMPOSE)).status).toBe(200);
    expect((await check(LEAF_B, OPS.COMMUNICATION_DISPATCH)).status).toBe(403);
    expect((await check(LEAF_C, OPS.COMMUNICATION_COMPOSE)).status).toBe(403);
    // Directory presence alone (the staff row at the group root) added nothing for the third leaf.
    expect(
      prisma.staff_leaf_assignments.rows.filter(
        (r: any) => r.organization_id === LEAF_C,
      ),
    ).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001 FR-011: the audience is server-derived from consent, a client list is ignored by refusal, and dispatch needs its own capability', async () => {
    restore = overrideInstitutionAuthorityForTest({
      [OPS.COMMUNICATION_COMPOSE]: ['teacher'],
      [OPS.COMMUNICATION_DISPATCH]: ['admin'],
    });
    const prisma = createAuthorityPrisma();
    const sandbox = {
      send: jest.fn((id: string) => ({ receiptRef: `sandbox:${id}` })),
    };
    grantRole(prisma, ADMIN, LEAF_A, 'teacher');
    grantRole(prisma, DISPATCHER, LEAF_A, 'admin');
    for (const [u, op] of [
      [ADMIN, OPS.COMMUNICATION_COMPOSE],
      [DISPATCHER, OPS.COMMUNICATION_DISPATCH],
    ] as const) {
      assignment(prisma, {
        organization_id: LEAF_A,
        staff_user_id: u,
        operation_id: op,
        effective_from: new Date('2026-01-01'),
      });
    }
    const consent = (
      id: string,
      org: string,
      subj: string,
      rcpt: string,
      granted: boolean,
    ) =>
      prisma.institution_message_consents.rows.push({
        id,
        tenant_id: TENANT,
        organization_id: org,
        subject_id: subj,
        purpose_id: 'news',
        channel: 'sms',
        consent_granted: granted,
        purpose_enabled: true,
        channel_enabled: true,
        current_recipient_id: rcpt,
        updated_at: new Date('2026-01-01'),
      });
    consent('c1', LEAF_A, U(11), U(21), true);
    consent('c2', LEAF_A, U(12), U(22), false);
    consent('c3', LEAF_B, U(13), U(23), true);
    const service = new OrganizationCommunicationCompositionsService(
      prisma,
      sandbox as never,
    );
    const dto = {
      organization_id: LEAF_A,
      intent_id: U(200),
      purpose_id: 'news',
      channel: 'sms',
      content_version: 3,
      body: 'Hello',
    };
    expect(
      await statusOf(
        service.compose(as(ADMIN), { ...dto, recipient_ids: [U(23)] } as never),
      ),
    ).toEqual({ status: 400, code: 'COMMUNICATION.RECIPIENTS.NOT_ACCEPTED' });
    const row = await service.compose(as(ADMIN), dto as never);
    expect(row).toMatchObject({ audience_count: 1, content_version: 3 });
    expect(
      prisma.communication_audience_snapshots.rows.map(
        (r: any) => r.recipient_id,
      ),
    ).toEqual([U(21)]);
    // Compose capability does not dispatch; dispatch is a different grant.
    expect(
      (
        await statusOf(
          service.dispatch(as(ADMIN), row.id, {
            organization_id: LEAF_A,
            intent_id: U(201),
            limit: 10,
          }),
        )
      ).status,
    ).toBe(403);
    expect(sandbox.send).not.toHaveBeenCalled();
    await expect(
      service.dispatch(as(DISPATCHER), row.id, {
        organization_id: LEAF_A,
        intent_id: U(201),
        limit: 10,
      }),
    ).resolves.toMatchObject({ sent_sandbox: 1, denied: 0 });
    expect(sandbox.send).toHaveBeenCalledTimes(1);
  });

  describe('merchant rows', () => {
    const OP = 'sandbox.collect';
    const setup = () => {
      restore = overrideInstitutionAuthorityForTest(
        {
          [OPS.MERCHANT_BINDING_PROPOSE]: ['bursar'],
          [OPS.MERCHANT_BINDING_APPROVE]: ['principal'],
          [OPS.MERCHANT_BINDING_REVOKE]: ['principal'],
        },
        [OP],
      );
      const prisma = createAuthorityPrisma();
      grantRole(prisma, MAKER, LEAF_A, 'bursar');
      grantRole(prisma, APPROVER, LEAF_A, 'principal');
      return {
        prisma,
        service: new OrganizationMerchantBindingsService(prisma),
      };
    };
    let n = 300;
    const propose = (account = 'acct-11112222') => ({
      organization_id: LEAF_A,
      intent_id: U(++n),
      provider_operation_id: OP,
      environment: 'sandbox' as const,
      merchant_owner_ref: 'owner-001',
      merchant_account_ref: account,
    });
    const approve = (digest: string) => ({
      organization_id: LEAF_A,
      intent_id: U(++n),
      reviewed_digest: digest,
      owner_verified: true,
      owner_verification_ref: 'kyc-1',
    });

    it('BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001 FR-013: a binding needs an independent approver on the exact leaf; group directory, staff assignment and unadmitted operations create none', async () => {
      const { prisma, service } = setup();
      const proposed = await service.propose(as(MAKER), propose());
      expect(proposed.state).toBe('proposed');
      expect(
        (
          await statusOf(
            service.approve(
              as(MAKER),
              proposed.id,
              approve(proposed.binding_digest),
            ),
          )
        ).status,
      ).toBe(403);
      const active = await service.approve(
        as(APPROVER),
        proposed.id,
        approve(proposed.binding_digest),
      );
      expect(active).toMatchObject({
        state: 'active',
        organization_id: LEAF_A,
        approved_by: APPROVER,
      });
      // Group-root bursar with a staff assignment is still refused.
      grantRole(prisma, DISPATCHER, GROUP_ROOT, 'bursar');
      assignment(prisma, {
        organization_id: LEAF_A,
        staff_user_id: DISPATCHER,
        operation_id: OPS.COMMUNICATION_COMPOSE,
        effective_from: new Date('2026-01-01'),
      });
      expect(
        (await statusOf(service.propose(as(DISPATCHER), propose()))).status,
      ).toBe(403);
      expect(
        (
          await statusOf(
            service.propose(as(MAKER), {
              ...propose(),
              provider_operation_id: 'other.op',
            }),
          )
        ).code,
      ).toBe('MERCHANT.PROVIDER_OPERATION.NOT_ADMITTED');
    });

    it('BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001 FR-014: a substituted digest is refused, a raced revocation wins, and initiation uses the exact binding while reconciliation keeps the original identity', async () => {
      const { prisma, service } = setup();
      const reviewed = await service.propose(as(MAKER), propose());
      const substitute = await service.propose(
        as(MAKER),
        propose('acct-99998888'),
      );
      expect(
        await statusOf(
          service.approve(
            as(APPROVER),
            substitute.id,
            approve(reviewed.binding_digest),
          ),
        ),
      ).toEqual({ status: 409, code: 'MERCHANT.BINDING.SUBSTITUTED' });
      await service.revoke(as(APPROVER), substitute.id, {
        organization_id: LEAF_A,
        intent_id: U(++n),
        reason: 'raced',
      });
      expect(
        (
          await statusOf(
            service.approve(
              as(APPROVER),
              substitute.id,
              approve(substitute.binding_digest),
            ),
          )
        ).status,
      ).toBe(409);
      expect(
        prisma.merchant_bindings.rows.filter((r: any) => r.state === 'active'),
      ).toHaveLength(0);

      await service.approve(
        as(APPROVER),
        reviewed.id,
        approve(reviewed.binding_digest),
      );
      const init = (extra: Record<string, unknown> = {}) => ({
        tenantId: TENANT,
        organizationId: LEAF_A,
        bindingId: reviewed.id,
        providerOperationId: OP,
        environment: 'sandbox',
        merchantAccountRef: 'acct-11112222',
        ...extra,
      });
      const original = await assertPaymentInitiationBinding(prisma, init());
      for (const bad of [
        { organizationId: GROUP_ROOT },
        { organizationId: LEAF_B },
        { merchantAccountRef: 'acct-99998888' },
      ]) {
        expect(
          (await statusOf(assertPaymentInitiationBinding(prisma, init(bad))))
            .status,
        ).toBe(403);
      }
      await service.revoke(as(APPROVER), reviewed.id, {
        organization_id: LEAF_A,
        intent_id: U(++n),
        reason: 'closed',
      });
      expect(
        (await statusOf(assertPaymentInitiationBinding(prisma, init()))).status,
      ).toBe(403);
      expect(reconciliationMerchantIdentity(original)).toEqual(original);
    });
  });
});
