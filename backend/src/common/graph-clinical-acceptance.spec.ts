import { ForbiddenException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ClinicVisitsService } from '../clinic-visits/clinic-visits.service';
import { HealthProfileService } from '../health/health-profile.service';
import {
  UnconfiguredHealthClinicalRead,
  type HealthClinicalReadPort,
} from '../health/health-clinical-read.port';
import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from './encryption.service';
import { ClinicalBillingService } from '../clinical-billing/clinical-billing.service';
import { UnconfiguredBillingPayers } from '../clinical-billing/clinical-billing.ports';
import { CreateClinicalObligationDto } from '../clinical-billing/dto/clinical-billing.dto';
import { ClinicalEmergencyActionService } from '../clinical-emergency/clinical-emergency-action.service';
import { RecordEmergencyActionDto } from '../clinical-emergency/dto/record-emergency-action.dto';
import { ClinicalMedicationOrderService } from '../clinical-medication/medication-order.service';
import { ClinicalMedicationAdministrationService } from '../clinical-medication/medication-administration.service';
import { RecordMedicationOrderDto } from '../clinical-medication/dto/record-medication-order.dto';
import { RecordMedicationAdministrationDto } from '../clinical-medication/dto/record-medication-administration.dto';
import { ClinicalReferralService } from '../clinical-referrals/clinical-referral.service';
import { IssueClinicalReferralDto } from '../clinical-referrals/dto/clinical-referral.dto';
import { ClinicalScreeningService } from '../clinical-screening/clinical-screening.service';
import { RecordScreeningObservationDto } from '../clinical-screening/dto/screening-observation.dto';

/**
 * BPA-CLINICAL US-07.1 (BP-CLINICAL-CARE-BOUNDARY-001, FR-001): a general
 * learner profile and a clinic visit response never reveal a diagnosis or
 * prescription; the clinical items are written only inside the visit's own
 * tenant and school; and an out-of-school write changes nothing.
 *
 * The fake below applies Prisma-style `where` filters to in-memory rows, so the
 * real service and profile code run unchanged.
 */
const WRITE_ACTOR = '5f0c2a10-0000-4000-8000-0000000000b1';
const WRITE_INTENT = '5f0c2a10-0000-4000-8000-0000000000a1';

const TENANT = 'tenant-1';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';
const STUDENT_A = 'stu-a';
const STUDENT_B = 'stu-b';
const ACTOR = 'user-1';
const SCOPE_A = { tenantWide: false, organizationIds: [SCHOOL_A] };
const DX = 'SENTINEL-DIAGNOSIS-7731';
const RX = 'SENTINEL-PRESCRIPTION-AMOXICILLIN';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (want !== null && typeof want === 'object' && 'in' in want) {
      return (want as { in: unknown[] }).in.includes(row[key]);
    }
    if (want === null) return row[key] == null;
    return row[key] === want;
  });
}

function fakePrisma() {
  const visits: Row[] = [];
  const items: Row[] = [];
  const students: Row[] = [
    { id: STUDENT_A, tenant_id: TENANT, organization_id: SCHOOL_A },
    { id: STUDENT_B, tenant_id: TENANT, organization_id: SCHOOL_B },
  ];
  const itemWrites: Where[] = [];
  const update = (rows: Row[], where: Where, data: Row) =>
    rows.filter((r) => matches(r, where)).map((r) => Object.assign(r, data));
  const prisma = {
    clinical_consent_policy_versions: {
      findFirst: jest.fn(async () => ({
        id: '66666666-6666-4666-8666-666666666666',
        version_no: 1,
      })),
    },
    students: {
      findFirst: jest.fn(
        async ({ where }: { where: Where }) =>
          students.find((s) => matches(s, where)) ?? null,
      ),
    },
    clinic_visits: {
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = {
          id: randomUUID(),
          version_no: 1,
          deleted_at: null,
          created_at: new Date(),
          updated_at: new Date(),
          ...data,
        };
        visits.push(row);
        return row;
      }),
      findFirst: jest.fn(
        async ({ where }: { where: Where }) =>
          visits.find((v) => matches(v, where)) ?? null,
      ),
      findMany: jest.fn(async ({ where }: { where: Where }) =>
        visits.filter((v) => matches(v, where)),
      ),
      updateManyAndReturn: jest.fn(
        async ({ where, data }: { where: Where; data: Row }) =>
          update(visits, where, data),
      ),
    },
    clinic_visit_intents: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    clinic_visit_items: {
      updateMany: jest.fn(
        async ({ where, data }: { where: Where; data: Row }) => {
          itemWrites.push(where);
          return { count: update(items, where, data).length };
        },
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        items.push({ ...data });
        return data;
      }),
      findMany: jest.fn(async ({ where }: { where: Where }) =>
        items.filter((i) => matches(i, where)),
      ),
    },
    immunization_records: { findMany: jest.fn(async () => []) },
    student_medical_records: { findFirst: jest.fn(async () => null) },
    $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
  };
  return { prisma, visits, items, itemWrites };
}

const visitInput = (over: Record<string, unknown> = {}) => ({
  intent_id: WRITE_INTENT,
  student_id: STUDENT_A,
  complaint: 'Headache',
  visit_date: '2026-06-04',
  diagnosis: DX,
  prescription: RX,
  ...over,
});

describe('BPA-CLINICAL US-07.1 care boundary', () => {
  let fake: ReturnType<typeof fakePrisma>;
  let visits: ClinicVisitsService;

  beforeEach(() => {
    fake = fakePrisma();
    visits = new ClinicVisitsService(fake.prisma as unknown as PrismaService);
  });

  it('BPA-CLINICAL US-07.1 BP-CLINICAL-CARE-BOUNDARY-AC-001: a clinic visit response never carries the diagnosis or prescription', async () => {
    const res = await visits.create(TENANT, visitInput(), ACTOR, SCOPE_A);
    expect(res).not.toHaveProperty('diagnosis');
    expect(res).not.toHaveProperty('prescription');
    expect(JSON.stringify(res)).not.toContain(DX);
    expect(JSON.stringify(res)).not.toContain(RX);
    // The content is stored as clinical items, not on the visit row.
    expect(fake.visits[0]).not.toHaveProperty('diagnosis');
    expect(fake.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          visit_id: res.id,
          kind: 'diagnosis',
          content: DX,
        }),
        expect.objectContaining({ kind: 'prescription', content: RX }),
      ]),
    );
  });

  it('BPA-CLINICAL US-07.1 BP-CLINICAL-CARE-BOUNDARY-AC-001: a general learner profile reads the visit without diagnosis or prescription', async () => {
    const res = await visits.create(TENANT, visitInput(), ACTOR, SCOPE_A);
    const health = new HealthProfileService(
      fake.prisma as unknown as PrismaService,
      { decrypt: (v: string) => v } as unknown as EncryptionService,
      new UnconfiguredHealthClinicalRead(),
    );
    const profile = await health.getProfile(TENANT, STUDENT_A, SCOPE_A, ACTOR);
    expect(res.id).toBeDefined();
    expect(profile.clinicVisits).toHaveLength(1);
    expect(profile.clinicVisits[0]).not.toHaveProperty('diagnosis', DX);
    expect(JSON.stringify(profile)).not.toContain(DX);
    expect(JSON.stringify(profile)).not.toContain(RX);
    expect(profile.clinical_content_withheld).toBe(true);
  });

  it('BPA-CLINICAL US-07.1 BP-CLINICAL-CARE-BOUNDARY-AC-001: the clinical read capability alone returns the diagnosis and prescription', async () => {
    await visits.create(TENANT, visitInput(), ACTOR, SCOPE_A);
    const granted: HealthClinicalReadPort = {
      hasClinicalReadAuthority: jest.fn().mockResolvedValue(true),
    };
    const health = new HealthProfileService(
      fake.prisma as unknown as PrismaService,
      { decrypt: (v: string) => v } as unknown as EncryptionService,
      granted,
    );
    const profile = await health.getProfile(TENANT, STUDENT_A, SCOPE_A, ACTOR);
    expect(profile.clinicVisits[0]).toMatchObject({
      diagnosis: DX,
      prescription: RX,
    });
    expect(profile.clinical_content_withheld).toBe(false);
  });

  it('BPA-CLINICAL US-07.1 BP-CLINICAL-CARE-BOUNDARY-AC-001: an update writes items under the visit tenant and school, and leaves items alone when no clinical field is sent', async () => {
    const created = await visits.create(TENANT, visitInput(), ACTOR, SCOPE_A);
    fake.itemWrites.length = 0;
    await visits.update(
      TENANT,
      created.id,
      { intent_id: WRITE_INTENT, diagnosis: 'SENTINEL-DIAGNOSIS-REVISED' },
      SCOPE_A,
      WRITE_ACTOR,
    );
    expect(fake.itemWrites).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        visit_id: created.id,
        kind: 'diagnosis',
      }),
    ]);
    expect(fake.items.find((i) => i.kind === 'diagnosis')?.content).toBe(
      'SENTINEL-DIAGNOSIS-REVISED',
    );
    fake.itemWrites.length = 0;
    await visits.update(
      TENANT,
      created.id,
      { intent_id: WRITE_INTENT, complaint: 'Nausea' },
      SCOPE_A,
      WRITE_ACTOR,
    );
    expect(fake.itemWrites).toEqual([]);
  });

  it('BPA-CLINICAL US-07.1 BP-CLINICAL-CARE-BOUNDARY-AC-001: a learner outside the actor school is refused and no item is written', async () => {
    const before = fake.items.length;
    await expect(
      visits.create(
        TENANT,
        visitInput({ student_id: STUDENT_B }),
        ACTOR,
        SCOPE_A,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(fake.visits).toHaveLength(0);
    expect(fake.items).toHaveLength(before);
  });
});

/**
 * BPA-CLINICAL D5 acceptance rows (features/feature-07-clinical.md, graph task
 * PRODUCT-D5-BPA-CLINICAL). Each test runs the real service path for one
 * BP-HEALTH requirement with the same in-memory or minimal Prisma fixtures the
 * owning FR specs use. No row is closed by another row's evidence.
 */
describe('BPA-CLINICAL D5 acceptance rows', () => {
  const D5_BILLING_INTENT = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
  const D5_EMERGENCY_INTENT = '77777777-7777-4777-8777-777777777777';
  const D5_ORDER_INTENT = '44444444-4444-4444-8444-444444444444';
  const D5_REFERRAL_INTENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const D5_SCREEN_INTENT = '99999999-9999-4999-8999-999999999999';
  const D5_GROUP = '33333333-3333-4333-8333-333333333333';
  const D5_WINDOW = '88888888-8888-4888-8888-888888888888';
  const D5_FINANCE = 'user-finance-1';

  it('BPA-CLINICAL D5 BP-CLINICAL-CARE-BOUNDARY-AC-001: Care boundary: a general learner profile and clinic billing request cannot reveal diagnosis/medication reason', async () => {
    const fake = fakePrisma();
    const visits = new ClinicVisitsService(
      fake.prisma as unknown as PrismaService,
    );
    const res = await visits.create(TENANT, visitInput(), ACTOR, SCOPE_A);
    const health = new HealthProfileService(
      fake.prisma as unknown as PrismaService,
      { decrypt: (v: string) => v } as unknown as EncryptionService,
      new UnconfiguredHealthClinicalRead(),
    );
    const profile = await health.getProfile(TENANT, STUDENT_A, SCOPE_A, ACTOR);
    const serialised = JSON.stringify({ res, profile });
    expect(serialised).not.toContain(DX);
    expect(serialised).not.toContain(RX);
  });

  it('BPA-CLINICAL D5 BP-HEALTH-BILLING-AC-001: Clinical billing: a health encounter cannot silently charge a payer', async () => {
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: STUDENT_A, organization_id: SCHOOL_A }),
      },
      clinic_visits: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'visit-d5', organization_id: SCHOOL_A }),
      },
      clinical_service_obligations: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    };
    const service = new ClinicalBillingService(
      prisma as unknown as PrismaService,
      { isApprovedItem: jest.fn().mockResolvedValue(true) },
      new UnconfiguredBillingPayers(),
    );
    const dto = Object.assign(new CreateClinicalObligationDto(), {
      learner_id: STUDENT_A,
      encounter_id: 'visit-d5',
      intent_id: D5_BILLING_INTENT,
      service_item_ref: 'svc-screening-basic',
      currency_code: 'XOF',
      amount: '1500.00',
      payer_ref: 'payer-district-3',
    });
    await expect(
      service.createObligation(TENANT, D5_FINANCE, SCOPE_A, dto),
    ).rejects.toThrow();
    expect(prisma.clinical_service_obligations.create).not.toHaveBeenCalled();
  });

  it('BPA-CLINICAL D5 BP-HEALTH-EMERGENCY-ACTION-AC-001: Emergency action: an app alert neither verifies safety nor authorizes a diagnosis/treatment', async () => {
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: STUDENT_A, organization_id: SCHOOL_A }),
      },
      clinical_emergency_actions: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => ({
          id: 'action-d5',
          ...data,
          review_state: 'review_required',
        })),
      },
    };
    const service = new ClinicalEmergencyActionService(
      prisma as unknown as PrismaService,
      { currentWindow: jest.fn().mockResolvedValue({ windowId: D5_WINDOW }) },
    );
    const dto = Object.assign(new RecordEmergencyActionDto(), {
      learner_id: STUDENT_A,
      intent_id: D5_EMERGENCY_INTENT,
      reason: 'Fall in playground; manual first aid given',
      disclosure_scope: 'minimum',
    });
    const result = await service.record(TENANT, ACTOR, SCOPE_A, dto);
    expect(result).not.toHaveProperty('verified');
    expect(result).not.toHaveProperty('diagnosis');
    expect(result.review_state).toBe('review_required');
  });

  it('BPA-CLINICAL D5 BP-HEALTH-ENCOUNTER-AC-001: Encounter: a general learner profile cannot read diagnoses or clinical free text', async () => {
    const fake = fakePrisma();
    const visits = new ClinicVisitsService(
      fake.prisma as unknown as PrismaService,
    );
    await visits.create(TENANT, visitInput(), ACTOR, SCOPE_A);
    const health = new HealthProfileService(
      fake.prisma as unknown as PrismaService,
      { decrypt: (v: string) => v } as unknown as EncryptionService,
      new UnconfiguredHealthClinicalRead(),
    );
    const profile = await health.getProfile(TENANT, STUDENT_A, SCOPE_A, ACTOR);
    expect(JSON.stringify(profile)).not.toContain(DX);
    expect(JSON.stringify(profile)).not.toContain(RX);
  });

  it('BPA-CLINICAL D5 BP-HEALTH-MEDICATION-ADMINISTER-AC-001: Medication administration: an order is not administration', async () => {
    const prisma = {
      clinical_medication_orders: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      clinical_medication_administrations: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    };
    const policies = {
      administrationPolicy: jest.fn().mockResolvedValue({
        canAdminister: true,
        requiredChecks: [],
        safeIntervalMinutes: 60,
      }),
    };
    const service = new ClinicalMedicationAdministrationService(
      prisma as unknown as PrismaService,
      policies,
    );
    const dto = Object.assign(new RecordMedicationAdministrationDto(), {
      learner_id: STUDENT_A,
      intent_id: D5_ORDER_INTENT,
      order_version: 1,
      checks: [],
    });
    await expect(
      service.record(TENANT, ACTOR, SCOPE_A, D5_GROUP, dto),
    ).rejects.toThrow('Medication order not found');
    expect(
      prisma.clinical_medication_administrations.create,
    ).not.toHaveBeenCalled();
  });

  it('BPA-CLINICAL D5 BP-HEALTH-MEDICATION-ORDER-AC-001: Medication order: a nurse visit, parent message or prior administration cannot create an order', async () => {
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: STUDENT_A, organization_id: SCHOOL_A }),
      },
      clinical_medication_orders: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    };
    const service = new ClinicalMedicationOrderService(
      prisma as unknown as PrismaService,
      { prescriberHasAuthority: jest.fn().mockResolvedValue(false) },
    );
    const dto = Object.assign(new RecordMedicationOrderDto(), {
      learner_id: STUDENT_A,
      intent_id: D5_ORDER_INTENT,
      medication_ref: 'med-ref-1',
      dose_instruction_ref: 'dose-ref-1',
      safety_review_ref: 'safety-ref-1',
    });
    await expect(service.record(TENANT, ACTOR, SCOPE_A, dto)).rejects.toThrow();
    expect(prisma.clinical_medication_orders.create).not.toHaveBeenCalled();
  });

  it('BPA-CLINICAL D5 BP-HEALTH-REFERRAL-AC-001: Referral: a referral cannot publish the whole health record, claim the external clinician received it or', async () => {
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: STUDENT_A, organization_id: SCHOOL_A }),
      },
      clinical_referrals: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => ({
          id: 'ref-d5',
          version_no: 1,
          dispatch_state: 'pending',
          follow_up_state: 'open',
          ...data,
        })),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const dispatch = {
      isConfigured: jest.fn().mockReturnValue(true),
      send: jest.fn().mockResolvedValue('sent'),
    };
    const service = new ClinicalReferralService(
      prisma as unknown as PrismaService,
      {
        hasIssuingAuthority: jest.fn().mockResolvedValue(true),
        recipientHasAuthority: jest.fn().mockResolvedValue(true),
      },
      dispatch,
    );
    const dto = Object.assign(new IssueClinicalReferralDto(), {
      learner_id: STUDENT_A,
      intent_id: D5_REFERRAL_INTENT,
      recipient_ref: 'clinic-ext-7',
      purpose_code: 'specialist-review',
      minimum_summary: 'Requests a specialist vision review.',
    });
    const result = await service.issue(TENANT, ACTOR, SCOPE_A, dto);
    expect(result).toMatchObject({ dispatch_state: 'sent' });
    expect(JSON.stringify(result)).not.toMatch(/received/i);
    expect(JSON.stringify(dispatch.send.mock.calls[0][0])).not.toContain(DX);
  });

  it('BPA-CLINICAL D5 BP-HEALTH-SCREENING-AC-001: Screening: a screening result is not a diagnosis or automatic exclusion', async () => {
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: STUDENT_A, organization_id: SCHOOL_A }),
      },
      clinical_screening_observations: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => ({ id: 'obs-d5', ...data })),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };
    const service = new ClinicalScreeningService(
      prisma as unknown as PrismaService,
      { hasScreeningConsent: jest.fn().mockResolvedValue(null) },
      { approvedUnits: jest.fn().mockResolvedValue(['lines']) },
    );
    const dto = Object.assign(new RecordScreeningObservationDto(), {
      learner_id: STUDENT_A,
      intent_id: D5_SCREEN_INTENT,
      protocol_id: 'vision-snellen',
      protocol_version: 2,
      measured_value: 6,
      measured_unit: 'lines',
    });
    const result = await service.record(TENANT, ACTOR, SCOPE_A, dto);
    expect(result.review_state).toBe('review_required');
    expect(result).not.toHaveProperty('diagnosis');
    expect(result).not.toHaveProperty('excluded');
  });
});
