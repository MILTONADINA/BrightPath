import { HttpException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { ClinicalEncounterCreateService } from './clinical-encounter-create.service';
import { listClinicalMedicationOrders } from './clinical.helper';
import type { ClinicalCreateEncounterDto } from './dto/clinical.dto';

/**
 * US-07.3 (BP-HEALTH-MEDICATION-ORDER-AC-001): Medication order: a nurse
 * visit, parent message or prior administration cannot create an order.
 *
 * This group owns the encounter create and the order read. Given an
 * authorized prescriber's recorded order versions and a nurse recording a
 * visit with prescription text; when the visit is recorded and the orders are
 * read; then the visit created no order, and each order version is listed as
 * its own record with the exact learner and the prescriber's references.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL_A = '22222222-2222-4222-8222-222222222222';
const LEARNER = '33333333-3333-4333-8333-333333333333';
const NURSE = '55555555-5555-4555-8555-555555555555';
const GROUP = '99999999-9999-4999-8999-999999999999';
const SCOPE_A = { tenantWide: false, organizationIds: [SCHOOL_A] };

const version = (n: number) => ({
  id: `88888888-8888-4888-8888-00000000000${n}`,
  tenant_id: TENANT,
  organization_id: SCHOOL_A,
  learner_id: LEARNER,
  prescriber_actor_id: '12121212-1212-4121-8121-121212121212',
  intent_id: `77777777-7777-4777-8777-00000000000${n}`,
  order_group_id: GROUP,
  version_no: n,
  medication_ref: `US073-MED-${n}`,
  dose_instruction_ref: `US073-DOSE-${n}`,
  safety_review_ref: `US073-SAFETY-${n}`,
  effect_digest: 'd'.repeat(64),
  created_at: new Date(Date.UTC(2026, 10, 12, 8, n)),
});

function world() {
  const tx = {
    clinic_visits: {
      create: jest.fn(async () => ({
        id: '44444444-4444-4444-8444-444444444444',
        tenant_id: TENANT,
        student_id: LEARNER,
        organization_id: SCHOOL_A,
        version_no: 1,
        visit_date: new Date('2026-11-12T00:00:00Z'),
        visit_time: new Date('1970-01-01T08:00:00Z'),
        complaint: 'c',
        diagnosis: null,
        treatment: null,
        prescription: null,
        temperature: null,
        blood_pressure: null,
        weight: null,
        referred_to: null,
        return_to_class: true,
        attended_by: NURSE,
        notes: null,
        status: 'observation',
        deleted_at: null,
        created_at: new Date('2026-11-12T08:00:00Z'),
        updated_at: new Date('2026-11-12T08:00:00Z'),
        consent_policy_version_id: null,
      })),
    },
    clinic_visit_items: {
      updateMany: jest.fn(async () => ({ count: 0 })),
      create: jest.fn(async () => ({})),
    },
    clinic_visit_versions: { create: jest.fn(async () => ({})) },
    clinic_visit_intents: { create: jest.fn(async () => ({})) },
    audit_logs: { create: jest.fn(async () => ({})) },
    clinical_medication_orders: {
      create: jest.fn(),
      findMany: jest.fn(async () => [version(2), version(1)]),
    },
  };
  const prisma = {
    students: {
      findFirst: jest.fn(async () => ({
        id: LEARNER,
        organization_id: SCHOOL_A,
      })),
    },
    clinic_visit_intents: { findFirst: jest.fn(async () => null) },
    clinical_consent_policy_versions: {
      findFirst: jest.fn(async () => ({
        id: '77777777-7777-4777-8777-777777777777',
        version_no: 1,
      })),
    },
    clinical_medication_orders: { create: jest.fn() },
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  return { prisma, tx, db: prisma as unknown as PrismaService };
}

const ctx = { tenantId: TENANT, actorId: NURSE, scope: SCOPE_A };

describe('US-07.3 record a medication order', () => {
  it('BP-HEALTH-MEDICATION-ORDER-AC-001: a nurse visit with prescription text creates no order', async () => {
    const { db, tx, prisma } = world();
    const service = new ClinicalEncounterCreateService(db, {
      hasEncounterCreateAuthority: async () => true,
      assentForEncounter: async () => true,
    });
    await service.create(TENANT, NURSE, SCOPE_A, {
      intent_id: '66666666-6666-4666-8666-666666666666',
      learner_id: LEARNER,
      complaint: 'c',
      visit_date: '2026-11-12',
      prescription: 'US073-PRESCRIPTION-TEXT',
    } as ClinicalCreateEncounterDto);
    expect(tx.clinical_medication_orders.create).not.toHaveBeenCalled();
    expect(prisma.clinical_medication_orders.create).not.toHaveBeenCalled();
  });

  it('BP-HEALTH-MEDICATION-ORDER-AC-001: each order version is its own record for the exact learner', async () => {
    const { db, tx } = world();
    const page = await listClinicalMedicationOrders(
      db,
      { readGrant: async () => ({ clinicalContentRead: true }) },
      ctx,
      { learner_id: LEARNER, purpose: 'CLINICAL_CARE' },
    );
    expect(tx.clinical_medication_orders.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          learner_id: LEARNER,
        },
      }),
    );
    expect(page.data.map((o) => o.version_no)).toEqual([2, 1]);
    expect(new Set(page.data.map((o) => o.order_group_id))).toEqual(
      new Set([GROUP]),
    );
    // The prescriber's references are returned exactly; no dose is invented.
    expect(page.data[1].clinical).toEqual({
      medication_ref: 'US073-MED-1',
      dose_instruction_ref: 'US073-DOSE-1',
      safety_review_ref: 'US073-SAFETY-1',
    });
  });

  it('BP-HEALTH-MEDICATION-ORDER-AC-001: a parent or other reader without a granted purpose is refused', async () => {
    const { db, tx } = world();
    const err = (await listClinicalMedicationOrders(
      db,
      { readGrant: async () => null },
      ctx,
      { learner_id: LEARNER, purpose: 'GUARDIAN_VIEW' },
    ).catch((e: unknown) => e)) as HttpException;
    expect(err.getStatus()).toBe(403);
    expect(tx.clinical_medication_orders.findMany).not.toHaveBeenCalled();
  });
});
