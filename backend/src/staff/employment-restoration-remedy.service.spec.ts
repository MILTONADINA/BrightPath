import { ForbiddenException, HttpException } from '@nestjs/common';
import { EmploymentRestorationRemedyService } from './employment-restoration-remedy.service';
import { createRestorationWithRemedies } from './employment-appeal.helper';
import {
  EmploymentRestorationRemedyReconcileDto,
  type EmploymentRestorationRemedyKind,
} from './dto/employment-restoration-remedy.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';
const DECIDER = '44444444-4444-4444-8444-444444444444';
const RESTORER = '45454545-4545-4545-8545-454545454545';
const APPEAL = '66666666-6666-4666-8666-666666666666';
const RESTORATION = '67676767-6767-4676-8676-676767676767';
const SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [ORG],
};
const KINDS: EmploymentRestorationRemedyKind[] = [
  'employment',
  'access',
  'custody',
  'payroll',
];

type Remedy = {
  id: string;
  tenant_id: string;
  organization_id: string;
  restoration_id: string;
  kind: string;
  status: string;
  reason: string | null;
  reconcile_intent_id: string | null;
  reconciled_by: string | null;
  reconciled_at: Date | null;
};

function build() {
  const remedies: Remedy[] = [];
  const tx = {
    employment_restorations: {
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: RESTORATION, ...data }),
        ),
      findFirst: jest.fn().mockResolvedValue({
        id: RESTORATION,
        appeal_id: APPEAL,
        staff_id: STAFF,
        organization_id: ORG,
      }),
    },
    employment_appeals: {
      findFirst: jest.fn().mockResolvedValue({ decided_by: DECIDER }),
    },
    employment_restoration_remedies: {
      createMany: jest.fn().mockImplementation(({ data }) => {
        for (const row of data) {
          remedies.push({
            id: `remedy-${row.kind}`,
            status: 'pending',
            reason: null,
            reconcile_intent_id: null,
            reconciled_by: null,
            reconciled_at: null,
            ...row,
          });
        }
        return Promise.resolve({ count: data.length });
      }),
      findMany: jest
        .fn()
        .mockImplementation(() => Promise.resolve([...remedies])),
      findFirst: jest
        .fn()
        .mockImplementation(({ where }) =>
          Promise.resolve(
            remedies.find((r) =>
              where.id
                ? r.id === where.id && r.restoration_id === where.restoration_id
                : r.reconcile_intent_id === where.reconcile_intent_id,
            ) ?? null,
          ),
        ),
      updateMany: jest.fn().mockImplementation(({ where, data }) => {
        const row = remedies.find(
          (r) => r.id === where.id && r.status === where.status,
        );
        if (!row) return Promise.resolve({ count: 0 });
        Object.assign(row, data);
        return Promise.resolve({ count: 1 });
      }),
    },
    employment_transitions: {
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    user_roles: {
      create: jest.fn(),
      createMany: jest.fn(),
      upsert: jest.fn(),
      update: jest.fn(),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return {
    tx,
    remedies,
    service: new EmploymentRestorationRemedyService(prisma),
  };
}

const reconcileDto = (intent: string, reason = 'reference ref-7') =>
  Object.assign(new EmploymentRestorationRemedyReconcileDto(), {
    intent_id: intent,
    reason,
  });

async function restoreAll(tx: ReturnType<typeof build>['tx']) {
  return createRestorationWithRemedies(tx as any, {
    tenantId: TENANT,
    appeal: { id: APPEAL, staff_id: STAFF, organization_id: ORG },
    intentId: 'd0000000-0000-4000-8000-000000000001',
    actorUserId: RESTORER,
    remedies: KINDS,
  });
}

describe('FR-014 restoration is a new linked transition whose remedies reconcile separately', () => {
  it('records the restoration as a new row linked to the appeal and edits no prior row', async () => {
    const { tx } = build();
    const restoration = await restoreAll(tx);
    expect(tx.employment_restorations.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: ORG,
        appeal_id: APPEAL,
        restored_by: RESTORER,
      }),
    });
    expect(restoration.remedies.map((r) => [r.kind, r.status])).toEqual(
      KINDS.map((kind) => [kind, 'pending']),
    );
    expect(tx.employment_transitions.update).not.toHaveBeenCalled();
    expect(tx.employment_transitions.updateMany).not.toHaveBeenCalled();
    expect(tx.employment_transitions.delete).not.toHaveBeenCalled();
  });

  it('recreates no revoked grant: an access remedy only records that a separate grant is required', async () => {
    const { tx, service } = build();
    await restoreAll(tx);
    const access = await service.reconcile(
      RESTORATION,
      'remedy-access',
      TENANT,
      SCOPE,
      reconcileDto('e0000000-0000-4000-8000-000000000001'),
      RESTORER,
    );
    expect(access).toMatchObject({
      kind: 'access',
      status: 'reconciled',
      requires_separate_grant: true,
    });
    for (const fn of Object.values(tx.user_roles))
      expect(fn).not.toHaveBeenCalled();
  });

  it('reconciles each remedy separately, once, with a value-free audit row each', async () => {
    const { tx, service, remedies } = build();
    await restoreAll(tx);
    await service.reconcile(
      RESTORATION,
      'remedy-payroll',
      TENANT,
      SCOPE,
      reconcileDto(
        'e0000000-0000-4000-8000-000000000002',
        'payroll will reconcile arrears',
      ),
      RESTORER,
    );
    expect(remedies.map((r) => [r.kind, r.status])).toEqual([
      ['employment', 'pending'],
      ['access', 'pending'],
      ['custody', 'pending'],
      ['payroll', 'reconciled'],
    ]);
    const audit = tx.audit_logs.create.mock.calls[0][0].data;
    expect(audit).toMatchObject({
      action: 'employment.restoration.remedy_reconciled',
      changes: { remedy_kind: 'payroll' },
    });
    expect(JSON.stringify(audit)).not.toContain('arrears');

    const replay = await service.reconcile(
      RESTORATION,
      'remedy-payroll',
      TENANT,
      SCOPE,
      reconcileDto('e0000000-0000-4000-8000-000000000002'),
      RESTORER,
    );
    expect(replay.status).toBe('reconciled');
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);

    const again = await service
      .reconcile(
        RESTORATION,
        'remedy-payroll',
        TENANT,
        SCOPE,
        reconcileDto('e0000000-0000-4000-8000-000000000003'),
        RESTORER,
      )
      .catch((e: unknown) => e);
    expect((again as HttpException).getStatus()).toBe(409);

    for (const kind of ['employment', 'custody', 'access'] as const) {
      await service.reconcile(
        RESTORATION,
        `remedy-${kind}`,
        TENANT,
        SCOPE,
        reconcileDto(
          `e0000000-0000-4000-8000-00000000001${KINDS.indexOf(kind)}`,
        ),
        RESTORER,
      );
    }
    expect(remedies.every((r) => r.status === 'reconciled')).toBe(true);
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(4);
  });

  it('refuses the deciding actor and answers 404 outside the school scope', async () => {
    const { tx, service } = build();
    await restoreAll(tx);
    await expect(
      service.reconcile(
        RESTORATION,
        'remedy-employment',
        TENANT,
        SCOPE,
        reconcileDto('e0000000-0000-4000-8000-000000000020'),
        DECIDER,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    tx.employment_restorations.findFirst.mockResolvedValueOnce(null);
    const error = await service
      .reconcile(
        RESTORATION,
        'remedy-employment',
        TENANT,
        { tenantWide: false, organizationIds: [] },
        reconcileDto('e0000000-0000-4000-8000-000000000021'),
        RESTORER,
      )
      .catch((e: unknown) => e);
    expect((error as HttpException).getStatus()).toBe(404);
    expect(
      tx.employment_restoration_remedies.updateMany,
    ).not.toHaveBeenCalled();
  });
});
