import { HttpException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { ClinicalEncounterCreateService } from './clinical-encounter-create.service';
import {
  listClinicalEncounters,
  listClinicalMedicationOrders,
  toClinicalEncounterDto,
  toMedicationOrderListItem,
} from './clinical.helper';
import { ClinicalProjection } from './dto/clinical.dto';
import type { ClinicalCreateEncounterDto } from './dto/clinical.dto';

/**
 * FR-001 (BP-CLINICAL-CARE-BOUNDARY-001): encounter and medication order are
 * distinct records; a general projection reveals no diagnosis, medication
 * reason or clinical free text; an encounter never creates an order; errors
 * carry no learner identifier or clinical content.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL_A = '22222222-2222-4222-8222-222222222222';
const LEARNER = '33333333-3333-4333-8333-333333333333';
const ENCOUNTER = '44444444-4444-4444-8444-444444444444';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const ORDER = '88888888-8888-4888-8888-888888888888';
const GROUP = '99999999-9999-4999-8999-999999999999';
const SCOPE_A = { tenantWide: false, organizationIds: [SCHOOL_A] };
const DIAGNOSIS = 'DIAGNOSIS-SENTINEL';
const MEDICATION = 'MEDICATION-SENTINEL';

const encounterRow = () => ({
  id: ENCOUNTER,
  tenant_id: TENANT,
  student_id: LEARNER,
  organization_id: SCHOOL_A,
  version_no: 2,
  visit_date: new Date('2026-11-12T00:00:00Z'),
  visit_time: new Date('1970-01-01T09:00:00Z'),
  complaint: 'COMPLAINT-SENTINEL',
  diagnosis: DIAGNOSIS,
  treatment: 'TREATMENT-SENTINEL',
  prescription: 'PRESCRIPTION-SENTINEL',
  temperature: null,
  blood_pressure: '120/80',
  weight: null,
  referred_to: 'REFERRAL-SENTINEL',
  return_to_class: true,
  attended_by: ACTOR,
  notes: 'NOTES-SENTINEL',
  status: 'observation',
  deleted_at: null,
  created_at: new Date('2026-11-12T09:01:00Z'),
  updated_at: new Date('2026-11-12T09:30:00Z'),
  consent_policy_version_id: null,
});

const orderRow = () => ({
  id: ORDER,
  tenant_id: TENANT,
  organization_id: SCHOOL_A,
  learner_id: LEARNER,
  prescriber_actor_id: ACTOR,
  intent_id: ENCOUNTER,
  order_group_id: GROUP,
  version_no: 1,
  medication_ref: MEDICATION,
  dose_instruction_ref: 'DOSE-REF',
  safety_review_ref: 'SAFETY-REF',
  effect_digest: 'a'.repeat(64),
  created_at: new Date('2026-11-12T10:00:00Z'),
});

const SENTINELS = [
  DIAGNOSIS,
  'COMPLAINT-SENTINEL',
  'TREATMENT-SENTINEL',
  'PRESCRIPTION-SENTINEL',
  'REFERRAL-SENTINEL',
  'NOTES-SENTINEL',
  '120/80',
];

function readPrisma() {
  const tx = {
    clinic_visits: { findMany: jest.fn(async () => [encounterRow()]) },
    clinic_visit_items: { findMany: jest.fn(async () => []) },
    clinical_medication_orders: { findMany: jest.fn(async () => [orderRow()]) },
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

const general = {
  readGrant: jest.fn(async () => ({ clinicalContentRead: false })),
};
const ctx = { tenantId: TENANT, actorId: ACTOR, scope: SCOPE_A };

describe('FR-001 clinical care boundary (BP-CLINICAL-CARE-BOUNDARY-001)', () => {
  it('the general encounter projection carries no clinical content field', () => {
    const dto = toClinicalEncounterDto(
      encounterRow(),
      ClinicalProjection.GENERAL,
      { diagnosis: DIAGNOSIS },
    );
    const body = JSON.stringify(dto);
    for (const s of SENTINELS) expect(body).not.toContain(s);
    expect(dto.clinical).toBeNull();
  });

  it('the clinical projection is the only one that carries the content', () => {
    const dto = toClinicalEncounterDto(
      encounterRow(),
      ClinicalProjection.CLINICAL,
      { diagnosis: 'ITEM-DIAGNOSIS' },
    );
    expect(dto.clinical?.diagnosis).toBe('ITEM-DIAGNOSIS');
    expect(dto.clinical?.notes).toBe('NOTES-SENTINEL');
  });

  it('the general medication-order projection reveals no medication reference', () => {
    const item = toMedicationOrderListItem(
      orderRow(),
      ClinicalProjection.GENERAL,
    );
    expect(JSON.stringify(item)).not.toContain(MEDICATION);
    expect(item.clinical).toBeNull();
    expect(item).toMatchObject({ order_group_id: GROUP, version_no: 1 });
  });

  it('both lists return the general projection without the content capability', async () => {
    const { prisma } = readPrisma();
    const encounters = await listClinicalEncounters(prisma, general, ctx, {
      learner_id: LEARNER,
      purpose: 'CLINICAL_CARE',
    });
    const orders = await listClinicalMedicationOrders(prisma, general, ctx, {
      learner_id: LEARNER,
      purpose: 'CLINICAL_CARE',
    });
    const body = JSON.stringify([encounters, orders]);
    for (const s of [...SENTINELS, MEDICATION]) expect(body).not.toContain(s);
  });

  it('a tenant-wide scope never reads clinical content, even with a content grant', async () => {
    const { prisma, tx } = readPrisma();
    const contentGrant = {
      readGrant: jest.fn(async () => ({ clinicalContentRead: true })),
    };
    const page = await listClinicalEncounters(
      prisma,
      contentGrant,
      { ...ctx, scope: { tenantWide: true, organizationIds: [] } },
      { learner_id: LEARNER, purpose: 'CLINICAL_CARE' },
    );
    expect(page.projection).toBe('general');
    expect(JSON.stringify(page)).not.toContain(DIAGNOSIS);
    expect(tx.clinic_visit_items.findMany).not.toHaveBeenCalled();
  });

  it('an encounter create never writes a medication order record', async () => {
    const tx = {
      clinic_visits: { create: jest.fn(async () => encounterRow()) },
      clinic_visit_items: {
        updateMany: jest.fn(async () => ({ count: 0 })),
        create: jest.fn(async () => ({})),
      },
      clinic_visit_versions: { create: jest.fn(async () => ({})) },
      clinic_visit_intents: { create: jest.fn(async () => ({})) },
      audit_logs: { create: jest.fn(async () => ({})) },
      clinical_medication_orders: { create: jest.fn() },
      clinical_medication_administrations: { create: jest.fn() },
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
        findFirst: jest.fn(async () => ({ id: ENCOUNTER, version_no: 1 })),
      },
      $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    };
    const service = new ClinicalEncounterCreateService(
      prisma as unknown as PrismaService,
      {
        hasEncounterCreateAuthority: async () => true,
        assentForEncounter: async () => true,
      },
    );
    const out = await service.create(TENANT, ACTOR, SCOPE_A, {
      intent_id: ENCOUNTER,
      learner_id: LEARNER,
      complaint: 'COMPLAINT-SENTINEL',
      visit_date: '2026-11-12',
      prescription: 'PRESCRIPTION-SENTINEL',
    } as ClinicalCreateEncounterDto);

    expect(tx.clinical_medication_orders.create).not.toHaveBeenCalled();
    expect(
      tx.clinical_medication_administrations.create,
    ).not.toHaveBeenCalled();
    // The create response never echoes the clinical content back.
    expect(out.clinical).toBeNull();
    expect(JSON.stringify(out)).not.toContain('PRESCRIPTION-SENTINEL');
  });

  it('a refusal body names no learner id and no clinical content', async () => {
    const prisma = {
      students: {
        findFirst: jest.fn(async () => ({
          id: LEARNER,
          organization_id: SCHOOL_A,
        })),
      },
    };
    const service = new ClinicalEncounterCreateService(
      prisma as unknown as PrismaService,
      {
        hasEncounterCreateAuthority: async () => false,
        assentForEncounter: async () => false,
      },
    );
    const err = (await service
      .create(TENANT, ACTOR, SCOPE_A, {
        intent_id: ENCOUNTER,
        learner_id: LEARNER,
        complaint: 'x',
        visit_date: '2026-11-12',
        diagnosis: DIAGNOSIS,
      } as ClinicalCreateEncounterDto)
      .catch((e: unknown) => e)) as HttpException;
    const body = JSON.stringify(err.getResponse());
    expect(err.getStatus()).toBe(403);
    expect(body).not.toContain(LEARNER);
    expect(body).not.toContain(DIAGNOSIS);
  });

  it('BP-CLINICAL-CARE-BOUNDARY-001 a general encounter projection carries no clinical content field', () => {
    const dto = toClinicalEncounterDto(
      encounterRow(),
      ClinicalProjection.GENERAL,
      { diagnosis: DIAGNOSIS },
    );
    expect(dto.clinical).toBeNull();
    expect(JSON.stringify(dto)).not.toContain(DIAGNOSIS);
  });
});
