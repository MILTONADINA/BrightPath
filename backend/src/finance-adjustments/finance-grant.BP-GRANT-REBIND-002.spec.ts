import { Reflector } from '@nestjs/core';
import { FinanceCollectionCapabilityService } from '../finance-collection/finance-collection-capability.service';
import { FinanceAdjustmentsAdmissionGuard } from './finance-adjustments-admission.guard';
import {
  ADMIN,
  grantStoreFake,
  SCHOOL_A,
  SCHOOL_A2,
  seedGrant,
  STAFF,
  STAFF_2,
  TENANT_A,
} from '../auth/role-grants/role-grants.spec-helper';

/** Preparer STAFF and approver STAFF_2 at school A (different people, LB-07). */
function financeSchool() {
  const db = grantStoreFake();
  const preparer = seedGrant(db, {
    principal_id: STAFF,
    role: 'finance_preparer',
    granted_by: ADMIN,
  });
  seedGrant(db, {
    principal_id: STAFF_2,
    role: 'finance_approver',
    granted_by: ADMIN,
  });
  const userRoles = {
    findMany: jest.fn(async () => [
      { role: 'admin', organization_id: SCHOOL_A },
    ]),
  };
  Object.assign(db, { user_roles: userRoles });
  return { db, preparer, userRoles };
}

type Leaf = (
  tenantId: string,
  userId: string,
  operationId: string,
) => Promise<string | null>;
function leafOf(db: object): Leaf {
  const guard = new FinanceAdjustmentsAdmissionGuard(
    new Reflector(),
    db as never,
  );
  return (guard as unknown as { resolveLeaf: Leaf }).resolveLeaf.bind(guard);
}

describe('BP-GRANT-REBIND-002 finance capability decisions come from the role-grant store', () => {
  it('finance collection: a preparer grant holds fee, invoice and allocation in its school only', async () => {
    const { db, userRoles } = financeSchool();
    const svc = new FinanceCollectionCapabilityService(db as never);
    for (const cap of [
      'finance.fee.draft',
      'finance.invoice.issue',
      'finance.settlement.allocate',
    ] as const) {
      expect(await svc.organizationsWith(TENANT_A, STAFF, cap)).toEqual([
        SCHOOL_A,
      ]);
      expect(await svc.organizationsWith(TENANT_A, STAFF_2, cap)).toEqual([]);
      expect(await svc.organizationsWith(TENANT_A, ADMIN, cap)).toEqual([]);
    }
    expect(
      await svc.organizationsWith(TENANT_A, STAFF_2, 'finance.adjustment.read'),
    ).toEqual([SCHOOL_A]);
    expect(userRoles.findMany).not.toHaveBeenCalled();
  });

  it('finance collection: capabilities outside list A are held by nobody', async () => {
    const { db } = financeSchool();
    const svc = new FinanceCollectionCapabilityService(db as never);
    for (const cap of [
      'finance.waiver.apply',
      'finance.refund.approve',
      'finance.dispute.resolve',
    ] as const) {
      expect(await svc.organizationsWith(TENANT_A, STAFF, cap)).toEqual([]);
    }
  });

  it('finance collection: a revoked preparer grant holds nothing at the next boundary', async () => {
    const { db, preparer } = financeSchool();
    const svc = new FinanceCollectionCapabilityService(db as never);
    db.access_grant_revocations.rows.push({
      tenant_id: TENANT_A,
      grant_id: preparer.id,
    });
    expect(
      await svc.organizationsWith(TENANT_A, STAFF, 'finance.fee.draft'),
    ).toEqual([]);
  });

  it('BP-GRANT-REBIND-002 separation: the preparer prepares but never approves; the approver approves but never prepares', async () => {
    const { db, userRoles } = financeSchool();
    const leaf = leafOf(db);
    expect(await leaf(TENANT_A, STAFF, 'finance.correction.prepare')).toBe(
      SCHOOL_A,
    );
    expect(
      await leaf(TENANT_A, STAFF, 'finance.correction.approve'),
    ).toBeNull();
    expect(await leaf(TENANT_A, STAFF_2, 'finance.correction.approve')).toBe(
      SCHOOL_A,
    );
    expect(
      await leaf(TENANT_A, STAFF_2, 'finance.correction.prepare'),
    ).toBeNull();
    expect(await leaf(TENANT_A, STAFF_2, 'finance.correction.list')).toBe(
      SCHOOL_A,
    );
    expect(
      await leaf(TENANT_A, ADMIN, 'finance.correction.prepare'),
    ).toBeNull();
    expect(userRoles.findMany).not.toHaveBeenCalled();
  });

  it('finance adjustments: operations outside list A and two-school holders are denied', async () => {
    const { db } = financeSchool();
    seedGrant(db, {
      principal_id: STAFF,
      role: 'finance_preparer',
      granted_by: ADMIN,
      organization_id: SCHOOL_A2,
    });
    const leaf = leafOf(db);
    expect(await leaf(TENANT_A, STAFF_2, 'finance.export.generate')).toBeNull();
    // Two schools are ambiguous for a single-school operation (ADR-006).
    expect(
      await leaf(TENANT_A, STAFF, 'finance.correction.prepare'),
    ).toBeNull();
  });

  it('LB-06-F04: the reversal record capability is the preparer, the APPROVE duty is the approver', async () => {
    const { db } = financeSchool();
    const svc = new FinanceCollectionCapabilityService(db as never);
    expect(
      await svc.organizationsWith(TENANT_A, STAFF, 'finance.reversal.record'),
    ).toEqual([SCHOOL_A]);
    expect(
      await svc.organizationsWithApproval(
        TENANT_A,
        STAFF,
        'finance.reversal.record',
      ),
    ).toEqual([]);
    expect(
      await svc.organizationsWith(TENANT_A, STAFF_2, 'finance.reversal.record'),
    ).toEqual([]);
    expect(
      await svc.organizationsWithApproval(
        TENANT_A,
        STAFF_2,
        'finance.reversal.record',
      ),
    ).toEqual([SCHOOL_A]);
  });

  it('LB-06-F04: an approval duty outside the closed map is held by nobody', async () => {
    const { db } = financeSchool();
    const svc = new FinanceCollectionCapabilityService(db as never);
    expect(
      await svc.organizationsWithApproval(TENANT_A, STAFF, 'finance.fee.draft'),
    ).toEqual([]);
    expect(
      await svc.organizationsWithApproval(
        TENANT_A,
        STAFF_2,
        'finance.waiver.approve',
      ),
    ).toEqual([]);
  });
});
