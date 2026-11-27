import { HttpException } from '@nestjs/common';
import { RELEASE_OPERATION_DISABLED_KEY } from '../common/decorators/release-operation-disabled.decorator';
import {
  CLINICAL_EFFECT_CARDINALITY_KEY,
  ZERO_OR_ONE,
} from '../clinical-effects/clinical-effect.contract';
import type { PrismaService } from '../prisma/prisma.service';
import { ClinicalController } from './clinical.controller';
import {
  CLINICAL_ENCOUNTER_CAPABILITY_GRANTS,
  CLINICAL_RELEASE_OPERATION,
  listClinicalEncounters,
  listClinicalMedicationOrders,
} from './clinical.helper';

/**
 * US-07.1 (BP-CLINICAL-CARE-BOUNDARY-AC-001): Care boundary: a general learner
 * profile and clinic billing request cannot reveal diagnosis/medication reason.
 *
 * Given a school with clinical records, a non-clinical staff member and a
 * clinician; when the staff member reads, or an encounter is recorded; then no
 * diagnosis or medication reason is revealed, and the records stay distinct.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL_A = '22222222-2222-4222-8222-222222222222';
const LEARNER = '33333333-3333-4333-8333-333333333333';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const DIAGNOSIS = 'US071-DIAGNOSIS';
const MEDICATION = 'US071-MEDICATION';

function prismaWithRecords() {
  const tx = {
    clinic_visits: {
      findMany: jest.fn(async () => [
        {
          id: '44444444-4444-4444-8444-444444444444',
          tenant_id: TENANT,
          student_id: LEARNER,
          organization_id: SCHOOL_A,
          version_no: 1,
          visit_date: new Date('2026-11-12T00:00:00Z'),
          visit_time: new Date('1970-01-01T08:00:00Z'),
          complaint: 'US071-COMPLAINT',
          diagnosis: DIAGNOSIS,
          treatment: null,
          prescription: null,
          temperature: null,
          blood_pressure: null,
          weight: null,
          referred_to: null,
          return_to_class: true,
          attended_by: ACTOR,
          notes: null,
          status: 'observation',
          deleted_at: null,
          created_at: new Date('2026-11-12T08:01:00Z'),
          updated_at: new Date('2026-11-12T08:01:00Z'),
          consent_policy_version_id: null,
        },
      ]),
    },
    clinic_visit_items: {
      findMany: jest.fn(async () => [
        {
          visit_id: '44444444-4444-4444-8444-444444444444',
          kind: 'diagnosis',
          content: DIAGNOSIS,
        },
      ]),
    },
    clinical_medication_orders: {
      findMany: jest.fn(async () => [
        {
          id: '88888888-8888-4888-8888-888888888888',
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          learner_id: LEARNER,
          prescriber_actor_id: ACTOR,
          intent_id: '77777777-7777-4777-8777-777777777777',
          order_group_id: '99999999-9999-4999-8999-999999999999',
          version_no: 1,
          medication_ref: MEDICATION,
          dose_instruction_ref: 'US071-DOSE',
          safety_review_ref: 'US071-SAFETY',
          effect_digest: 'c'.repeat(64),
          created_at: new Date('2026-11-12T09:00:00Z'),
        },
      ]),
    },
    audit_logs: { create: jest.fn(async () => ({})) },
  };
  return {
    tx,
    prisma: {
      students: {
        findFirst: jest.fn(async () => ({
          id: LEARNER,
          organization_id: SCHOOL_A,
        })),
      },
      $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    } as unknown as PrismaService,
  };
}

const ctx = {
  tenantId: TENANT,
  actorId: ACTOR,
  scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
};
const query = { learner_id: LEARNER, purpose: 'SCHOOL_ADMINISTRATION' };

describe('US-07.1 separate encounter, medication and emergency authority', () => {
  it('BP-CLINICAL-CARE-BOUNDARY-AC-001: a non-clinical purpose sees no diagnosis or medication reason', async () => {
    const { prisma, tx } = prismaWithRecords();
    const nonClinical = {
      readGrant: jest.fn(async () => ({ clinicalContentRead: false })),
    };
    const encounters = await listClinicalEncounters(
      prisma,
      nonClinical,
      ctx,
      query,
    );
    const orders = await listClinicalMedicationOrders(
      prisma,
      nonClinical,
      ctx,
      query,
    );
    const body = JSON.stringify({ encounters, orders });
    expect(body).not.toContain(DIAGNOSIS);
    expect(body).not.toContain(MEDICATION);
    expect(body).not.toContain('US071-COMPLAINT');
    // The restricted items are not even read for a general projection.
    expect(tx.clinic_visit_items.findMany).not.toHaveBeenCalled();
  });

  it('BP-CLINICAL-CARE-BOUNDARY-AC-001: no actor without a granted purpose reads anything', async () => {
    const { prisma, tx } = prismaWithRecords();
    const none = { readGrant: jest.fn(async () => null) };
    const err = (await listClinicalEncounters(prisma, none, ctx, query).catch(
      (e: unknown) => e,
    )) as HttpException;
    expect(err.getStatus()).toBe(403);
    expect(tx.clinic_visits.findMany).not.toHaveBeenCalled();
  });

  it('BP-CLINICAL-CARE-BOUNDARY-AC-001: no role holds a clinical capability by rank', () => {
    expect(
      Object.values(CLINICAL_ENCOUNTER_CAPABILITY_GRANTS).length,
    ).toBeGreaterThan(0);
    for (const roles of Object.values(CLINICAL_ENCOUNTER_CAPABILITY_GRANTS)) {
      expect(roles).toHaveLength(0);
    }
  });

  it('BP-CLINICAL-CARE-BOUNDARY-AC-001: every route is release-disabled and the create declares ZERO_OR_ONE', () => {
    const proto = ClinicalController.prototype;
    expect(
      Reflect.getMetadata(RELEASE_OPERATION_DISABLED_KEY, ClinicalController),
    ).toBe(CLINICAL_RELEASE_OPERATION.FAMILY);
    expect(
      Reflect.getMetadata(RELEASE_OPERATION_DISABLED_KEY, proto.create),
    ).toBe(CLINICAL_RELEASE_OPERATION.ENCOUNTER_CREATE);
    expect(
      Reflect.getMetadata(RELEASE_OPERATION_DISABLED_KEY, proto.listEncounters),
    ).toBe(CLINICAL_RELEASE_OPERATION.ENCOUNTER_LIST);
    expect(
      Reflect.getMetadata(
        RELEASE_OPERATION_DISABLED_KEY,
        proto.listMedicationOrders,
      ),
    ).toBe(CLINICAL_RELEASE_OPERATION.MEDICATION_ORDER_LIST);
    expect(
      Reflect.getMetadata(CLINICAL_EFFECT_CARDINALITY_KEY, proto.create),
    ).toBe(ZERO_OR_ONE);
  });
});
