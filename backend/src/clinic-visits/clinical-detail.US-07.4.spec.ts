import { HttpException } from '@nestjs/common';
import { RELEASE_OPERATION_DISABLED_KEY } from '../common/decorators/release-operation-disabled.decorator';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { ClinicalDetailController } from './clinical-detail.controller';
import {
  CLINICAL_DETAIL_RELEASE_OPERATION,
  readClinicalMedicationOrderDetail,
} from './clinical-detail.helper';
import type { ClinicalReadPurposePort } from './clinical.helper';
import { ClinicalProjection } from './dto/clinical.dto';

/**
 * US-07.4 (BP-HEALTH-MEDICATION-ADMINISTER-AC-001) through the detail read
 * GET /clinical/medication-orders/{id}: the response names the current order
 * version an administration must bind to (an older version is visibly not
 * current, so the administration would be refused as stale), every query is
 * predicated on tenant, the learner leaf, the learner and the resource, and
 * no dosage is invented: the references are the prescriber's recorded values.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '19191919-1919-4919-8919-191919191919';
const SCHOOL_A = '22222222-2222-4222-8222-222222222222';
const SCHOOL_B = '29292929-2929-4929-8929-292929292929';
const LEARNER = '33333333-3333-4333-8333-333333333333';
const ORDER_V1 = '44444444-4444-4444-8444-444444444441';
const ORDER_V2 = '44444444-4444-4444-8444-444444444442';
const GROUP = '47474747-4747-4747-8747-474747474747';
const NURSE = '55555555-5555-4555-8555-555555555555';
const PRESCRIBER = '58585858-5858-4858-8858-585858585858';
const SCOPE_A = { tenantWide: false, organizationIds: [SCHOOL_A] };
const SCOPE_B = { tenantWide: false, organizationIds: [SCHOOL_B] };
const MEDICATION_REF = 'US074-MED-REF';
const DOSE_REF = 'US074-DOSE-REF';
const SAFETY_REF = 'US074-SAFETY-REF';

const orderRow = (id: string, version_no: number) => ({
  id,
  tenant_id: TENANT,
  organization_id: SCHOOL_A,
  learner_id: LEARNER,
  prescriber_actor_id: PRESCRIBER,
  intent_id: `66666666-6666-4666-8666-66666666666${version_no}`,
  order_group_id: GROUP,
  version_no,
  medication_ref: MEDICATION_REF,
  dose_instruction_ref: DOSE_REF,
  safety_review_ref: SAFETY_REF,
  effect_digest: 'a'.repeat(64),
  created_at: new Date(`2026-11-12T1${version_no}:00:00Z`),
});

type Where = Record<string, unknown>;

function world() {
  const rows = [orderRow(ORDER_V1, 1), orderRow(ORDER_V2, 2)];
  const inScope = (where: Where, row: (typeof rows)[number]) =>
    where.tenant_id === row.tenant_id &&
    (where.organization_id === undefined ||
      where.organization_id === row.organization_id ||
      ((where.organization_id as { in?: string[] }).in ?? []).includes(
        row.organization_id,
      )) &&
    (where.learner_id === undefined || where.learner_id === row.learner_id);
  const byId = (where: Where) =>
    rows.find((r) => r.id === where.id && inScope(where, r)) ?? null;
  const tx = {
    clinical_medication_orders: {
      findFirst: jest.fn(
        async ({ where, orderBy }: { where: Where; orderBy?: unknown }) => {
          if (orderBy) {
            const group = rows
              .filter((r) => r.order_group_id === where.order_group_id)
              .filter((r) => inScope(where, r))
              .sort((a, b) => b.version_no - a.version_no);
            return group[0]
              ? { id: group[0].id, version_no: group[0].version_no }
              : null;
          }
          return byId(where);
        },
      ),
    },
    audit_logs: { create: jest.fn(async (_args: { data: Where }) => ({})) },
  };
  const prisma = {
    clinical_medication_orders: {
      findFirst: jest.fn(async ({ where }: { where: Where }) => {
        const row = byId(where);
        return row
          ? {
              id: row.id,
              organization_id: row.organization_id,
              learner_id: row.learner_id,
            }
          : null;
      }),
    },
    students: {
      findFirst: jest.fn(async ({ where }: { where: Where }) =>
        where.id === LEARNER && where.tenant_id === TENANT
          ? { id: LEARNER, organization_id: SCHOOL_A }
          : null,
      ),
    },
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  return { prisma, tx, db: prisma as unknown as PrismaService };
}

const grant = (clinicalContentRead: boolean): ClinicalReadPurposePort => ({
  readGrant: jest.fn(async () => ({ clinicalContentRead })),
});

const ctx = (scope = SCOPE_A, tenantId = TENANT) => ({
  tenantId,
  actorId: NURSE,
  scope,
});

const PURPOSE = { purpose: 'MEDICATION_ADMINISTRATION' };

async function failure(p: Promise<unknown>): Promise<HttpException> {
  return (await p.catch((e: unknown) => e)) as HttpException;
}

describe('US-07.4 medication order detail read (GET /clinical/medication-orders/{id})', () => {
  it('exposes the current order_version the administration must bind to', async () => {
    const { db } = world();
    const body = await readClinicalMedicationOrderDetail(
      db,
      grant(true),
      ctx(),
      ORDER_V2,
      PURPOSE,
    );
    expect(body).toMatchObject({
      id: ORDER_V2,
      order_group_id: GROUP,
      learner_id: LEARNER,
      version_no: 2,
      prescriber_id: PRESCRIBER,
      current_order_id: ORDER_V2,
      current_version_no: 2,
      is_current: true,
      projection: ClinicalProjection.CLINICAL,
    });
  });

  it('an older order version is visibly not current and names the current version', async () => {
    const { db } = world();
    const body = await readClinicalMedicationOrderDetail(
      db,
      grant(true),
      ctx(),
      ORDER_V1,
      PURPOSE,
    );
    expect(body.version_no).toBe(1);
    expect(body.is_current).toBe(false);
    expect(body.current_order_id).toBe(ORDER_V2);
    expect(body.current_version_no).toBe(2);
  });

  it('no dosage is invented: references are the prescriber recorded values and there is no dose field', async () => {
    const { db } = world();
    const body = await readClinicalMedicationOrderDetail(
      db,
      grant(true),
      ctx(),
      ORDER_V2,
      PURPOSE,
    );
    expect(body.clinical).toEqual({
      medication_ref: MEDICATION_REF,
      dose_instruction_ref: DOSE_REF,
      safety_review_ref: SAFETY_REF,
    });
    const keys =
      JSON.stringify(Object.keys(body)) +
      JSON.stringify(Object.keys(body.clinical ?? {}));
    expect(keys).not.toMatch(/"dose"|"dosage"|"amount"|"quantity"/);
  });

  it('a non-clinical projection gets no medication, dose-instruction or safety references', async () => {
    const { db } = world();
    const body = await readClinicalMedicationOrderDetail(
      db,
      grant(false),
      ctx(),
      ORDER_V2,
      PURPOSE,
    );
    expect(body.projection).toBe(ClinicalProjection.GENERAL);
    expect(body.clinical).toBeNull();
    const serialized = JSON.stringify(body);
    for (const secret of [MEDICATION_REF, DOSE_REF, SAFETY_REF]) {
      expect(serialized).not.toContain(secret);
    }
  });

  it('every query predicates tenant, the learner leaf, the learner and the resource', async () => {
    const { db, prisma, tx } = world();
    await readClinicalMedicationOrderDetail(
      db,
      grant(true),
      ctx(),
      ORDER_V2,
      PURPOSE,
    );
    expect(
      prisma.clinical_medication_orders.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: ORDER_V2,
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL_A] },
    });
    const [rowQuery, currentQuery] =
      tx.clinical_medication_orders.findFirst.mock.calls.map((c) => c[0]);
    expect(rowQuery.where).toEqual({
      id: ORDER_V2,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      learner_id: LEARNER,
    });
    expect(currentQuery.where).toEqual({
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      learner_id: LEARNER,
      order_group_id: GROUP,
    });
    expect(currentQuery.orderBy).toEqual([{ version_no: 'desc' }]);
  });

  it('cross-tenant, cross-school and unknown orders answer one indistinguishable 404', async () => {
    const bodies: unknown[] = [];
    for (const [scope, tenant, id] of [
      [SCOPE_B, TENANT, ORDER_V2],
      [SCOPE_A, OTHER_TENANT, ORDER_V2],
      [SCOPE_A, TENANT, '45454545-4545-4545-8545-454545454545'],
    ] as const) {
      const { db, tx } = world();
      const err = await failure(
        readClinicalMedicationOrderDetail(
          db,
          grant(true),
          ctx(scope, tenant),
          id,
          PURPOSE,
        ),
      );
      expect(err.getStatus()).toBe(404);
      expect(tx.audit_logs.create).not.toHaveBeenCalled();
      bodies.push(err.getResponse());
    }
    expect(bodies[1]).toEqual(bodies[0]);
    expect(bodies[2]).toEqual(bodies[0]);
    expect((bodies[0] as { code?: string }).code).toBe(
      ErrorCode.RESOURCE_NOT_FOUND,
    );
  });

  it('no purpose is a 403 before any domain read', async () => {
    const { db, prisma } = world();
    const err = await failure(
      readClinicalMedicationOrderDetail(db, grant(true), ctx(), ORDER_V2, {}),
    );
    expect(err.getStatus()).toBe(403);
    expect(prisma.clinical_medication_orders.findFirst).not.toHaveBeenCalled();
  });

  it('FR-012: the read audit fact carries no medication reference and no learner id', async () => {
    const { db, tx } = world();
    await readClinicalMedicationOrderDetail(
      db,
      grant(true),
      ctx(),
      ORDER_V2,
      PURPOSE,
    );
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    const fact = JSON.stringify(tx.audit_logs.create.mock.calls[0][0]);
    for (const secret of [MEDICATION_REF, DOSE_REF, SAFETY_REF, LEARNER]) {
      expect(fact).not.toContain(secret);
    }
  });

  it('FR-009: the route is release-gated (disabled metadata present)', () => {
    expect(
      Reflect.getMetadata(
        RELEASE_OPERATION_DISABLED_KEY,
        ClinicalDetailController.prototype.readMedicationOrder,
      ),
    ).toBe(CLINICAL_DETAIL_RELEASE_OPERATION.MEDICATION_ORDER_READ);
  });
});
