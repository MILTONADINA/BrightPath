import { HttpException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import {
  CLINICAL_PAGE_DEFAULT,
  CLINICAL_PAGE_MAX,
  UnconfiguredClinicalReadPurpose,
  clinicalPageLimit,
  decodeClinicalCursor,
  encodeClinicalCursor,
  listClinicalMedicationOrders,
} from './clinical.helper';

/**
 * FR-003 (BP-HEALTH-MEDICATION-ORDER-001), read side: medication orders are
 * read only for the exact learner in its school leaf, under a granted purpose;
 * the order references appear only with the clinical content capability and
 * are returned exactly as the prescriber recorded them (no software dosage).
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL_A = '22222222-2222-4222-8222-222222222222';
const SCHOOL_B = '23232323-2323-4323-8323-232323232323';
const LEARNER = '33333333-3333-4333-8333-333333333333';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const GROUP = '99999999-9999-4999-8999-999999999999';

const order = (n: number) => ({
  id: `88888888-8888-4888-8888-${String(n).padStart(12, '0')}`,
  tenant_id: TENANT,
  organization_id: SCHOOL_A,
  learner_id: LEARNER,
  prescriber_actor_id: ACTOR,
  intent_id: `77777777-7777-4777-8777-${String(n).padStart(12, '0')}`,
  order_group_id: GROUP,
  version_no: n,
  medication_ref: `MED-${n}`,
  dose_instruction_ref: `DOSE-${n}`,
  safety_review_ref: `SAFETY-${n}`,
  effect_digest: 'b'.repeat(64),
  created_at: new Date(Date.UTC(2026, 10, 12, 10, 0, n)),
});

function makePrisma(rows = [order(2), order(1)], schoolOf = SCHOOL_A) {
  const tx = {
    clinical_medication_orders: { findMany: jest.fn(async () => rows) },
    audit_logs: { create: jest.fn(async () => ({})) },
  };
  const prisma = {
    students: {
      findFirst: jest.fn(async () => ({
        id: LEARNER,
        organization_id: schoolOf,
      })),
    },
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  return { prisma, tx, db: prisma as unknown as PrismaService };
}

const ctx = {
  tenantId: TENANT,
  actorId: ACTOR,
  scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
};
const clinical = {
  readGrant: jest.fn(async () => ({ clinicalContentRead: true })),
};
const statusOf = (e: unknown) => (e as HttpException).getStatus();
const codeOf = (e: unknown) =>
  ((e as HttpException).getResponse() as { code?: string }).code;

describe('FR-003 clinical medication-order read (BP-HEALTH-MEDICATION-ORDER-001)', () => {
  it('answers 403 with no purpose before any domain read', async () => {
    const { prisma, db } = makePrisma();
    const err = await listClinicalMedicationOrders(db, clinical, ctx, {
      learner_id: LEARNER,
    }).catch((e: unknown) => e);
    expect(statusOf(err)).toBe(403);
    expect(codeOf(err)).toBe(ErrorCode.CLINICAL_READ_PURPOSE_MISSING);
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('answers 403 when the shipped purpose port grants nothing', async () => {
    const { tx, db } = makePrisma();
    const err = await listClinicalMedicationOrders(
      db,
      new UnconfiguredClinicalReadPurpose(),
      ctx,
      { learner_id: LEARNER, purpose: 'CLINICAL_CARE' },
    ).catch((e: unknown) => e);
    expect(statusOf(err)).toBe(403);
    expect(tx.clinical_medication_orders.findMany).not.toHaveBeenCalled();
  });

  it('answers one identical 404 for a learner in a sibling school leaf', async () => {
    const { tx, db } = makePrisma(undefined, SCHOOL_B);
    const err = await listClinicalMedicationOrders(db, clinical, ctx, {
      learner_id: LEARNER,
      purpose: 'CLINICAL_CARE',
    }).catch((e: unknown) => e);
    expect(statusOf(err)).toBe(404);
    expect(JSON.stringify((err as HttpException).getResponse())).not.toContain(
      LEARNER,
    );
    expect(tx.clinical_medication_orders.findMany).not.toHaveBeenCalled();
  });

  it('predicates tenant, learner school leaf and learner and pages by keyset', async () => {
    const { tx, db } = makePrisma([order(3), order(2), order(1)]);
    const page = await listClinicalMedicationOrders(db, clinical, ctx, {
      learner_id: LEARNER,
      purpose: 'CLINICAL_CARE',
      limit: 2,
    });
    expect(tx.clinical_medication_orders.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        learner_id: LEARNER,
      },
      take: 3,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    });
    expect(page.data).toHaveLength(2);
    expect(page.next_cursor).toBe(encodeClinicalCursor(order(2).id));
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('continues from the cursor row through the native cursor', async () => {
    const { tx, db } = makePrisma([order(1)]);
    await listClinicalMedicationOrders(db, clinical, ctx, {
      learner_id: LEARNER,
      purpose: 'CLINICAL_CARE',
      cursor: encodeClinicalCursor(order(2).id),
    });
    expect(tx.clinical_medication_orders.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: { id: order(2).id }, skip: 1 }),
    );
  });

  it('returns the recorded references unchanged; the software adds no dose', async () => {
    const { db } = makePrisma([order(1)]);
    const page = await listClinicalMedicationOrders(db, clinical, ctx, {
      learner_id: LEARNER,
      purpose: 'CLINICAL_CARE',
    });
    expect(page.projection).toBe('clinical');
    expect(page.data[0].clinical).toEqual({
      medication_ref: 'MED-1',
      dose_instruction_ref: 'DOSE-1',
      safety_review_ref: 'SAFETY-1',
    });
    expect(Object.keys(page.data[0])).not.toContain('dose');
  });

  it('writes a read audit fact with no medication reference or learner id', async () => {
    const { tx, db } = makePrisma([order(1)]);
    await listClinicalMedicationOrders(db, clinical, ctx, {
      learner_id: LEARNER,
      purpose: 'CLINICAL_CARE',
    });
    const fact = JSON.stringify(tx.audit_logs.create.mock.calls[0]);
    expect(fact).not.toContain('MED-1');
    expect(fact).not.toContain(LEARNER);
  });

  it('defaults to 25 per page and never exceeds 100', () => {
    expect(clinicalPageLimit(undefined)).toBe(CLINICAL_PAGE_DEFAULT);
    expect(CLINICAL_PAGE_DEFAULT).toBe(25);
    expect(clinicalPageLimit(1000)).toBe(CLINICAL_PAGE_MAX);
    expect(CLINICAL_PAGE_MAX).toBe(100);
  });

  it('refuses a cursor that does not decode to a row id', () => {
    expect(() => decodeClinicalCursor('bm90LWEtY3Vyc29y')).toThrow(
      HttpException,
    );
    expect(decodeClinicalCursor(encodeClinicalCursor(GROUP))).toBe(GROUP);
  });
});
