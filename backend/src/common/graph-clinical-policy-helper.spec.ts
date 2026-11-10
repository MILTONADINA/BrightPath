import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ClinicalBillingService } from '../clinical-billing/clinical-billing.service';
import {
  UnconfiguredBillingPayers,
  type BillingCatalogPort,
  type BillingPayerPort,
} from '../clinical-billing/clinical-billing.ports';
import { toObligationResult } from '../clinical-billing/clinical-billing.helper';
import { CreateClinicalObligationDto } from '../clinical-billing/dto/clinical-billing.dto';
import { ClinicalEmergencyActionService } from '../clinical-emergency/clinical-emergency-action.service';
import type { EmergencyWindowPort } from '../clinical-emergency/clinical-emergency.ports';
import { RecordEmergencyActionDto } from '../clinical-emergency/dto/record-emergency-action.dto';
import { HealthProfileService } from '../health/health-profile.service';
import { UnconfiguredHealthClinicalRead } from '../health/health-clinical-read.port';
import { ClinicalMedicationOrderService } from '../clinical-medication/medication-order.service';
import { ClinicalMedicationAdministrationService } from '../clinical-medication/medication-administration.service';
import type {
  MedicationAdministrationPolicyPort,
  MedicationPrescriberPort,
} from '../clinical-medication/clinical-medication.ports';
import { RecordMedicationOrderDto } from '../clinical-medication/dto/record-medication-order.dto';
import { RecordMedicationAdministrationDto } from '../clinical-medication/dto/record-medication-administration.dto';
import { ClinicalReferralService } from '../clinical-referrals/clinical-referral.service';
import type {
  ReferralAuthorityPort,
  ReferralDispatchPort,
} from '../clinical-referrals/clinical-referral.ports';
import { IssueClinicalReferralDto } from '../clinical-referrals/dto/clinical-referral.dto';
import { ClinicalScreeningService } from '../clinical-screening/clinical-screening.service';
import {
  type ScreeningConsentPort,
  type ScreeningProtocolPort,
} from '../clinical-screening/clinical-screening.ports';
import { RecordScreeningObservationDto } from '../clinical-screening/dto/screening-observation.dto';
import { clinicVisitResponse } from '../clinic-visits/clinic-visits-list.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from './encryption.service';

/**
 * BPA-CLINICAL D2 acceptance rows (features/feature-07-clinical.md, graph task
 * PRODUCT-D2-BPA-CLINICAL). Each test drives the real service or helper path that
 * owns the behaviour for one BP-HEALTH requirement. Fixtures mirror the FR specs.
 */

const asPrisma = (value: object) => value as PrismaService;
const asEncryption = (value: object) => value as EncryptionService;
const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const ACTOR = 'user-clinic-1';
const LEARNER = 'stu-a';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };
const ENCOUNTER = 'visit-1';
const D2_INTENT = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const D2_ORDER_INTENT = '44444444-4444-4444-8444-444444444444';
const D2_REFERRAL_INTENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const D2_SCREEN_INTENT = '99999999-9999-4999-8999-999999999999';
const D2_EMERGENCY_INTENT = '77777777-7777-4777-8777-777777777777';
const WINDOW = '88888888-8888-4888-8888-888888888888';
const GROUP = '33333333-3333-4333-8333-333333333333';
const DIAGNOSIS = 'suspected malaria';
const PRESCRIPTION = 'artemether 20mg';

const visitRow = {
  id: ENCOUNTER,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  student_id: LEARNER,
  version_no: 1,
  visit_date: new Date('2026-11-02T00:00:00.000Z'),
  visit_time: new Date('1970-01-01T09:30:00.000Z'),
  complaint: 'headache and fever',
  diagnosis: DIAGNOSIS,
  treatment: 'oral rehydration',
  prescription: PRESCRIPTION,
  temperature: null,
  blood_pressure: null,
  weight: null,
  referred_to: null,
  return_to_class: false,
  attended_by: ACTOR,
  notes: 'sent home at noon',
  status: 'observation',
  deleted_at: null,
  created_at: new Date('2026-11-02T10:00:00.000Z'),
  updated_at: new Date('2026-11-02T10:00:00.000Z'),
};

describe('BPA-CLINICAL D2 acceptance rows', () => {
  it('BPA-CLINICAL D2 BP-CLINICAL-CARE-BOUNDARY-AC-001: Care boundary: a general learner profile and clinic billing request cannot reveal diagnosis/medication reason', () => {
    const general = clinicVisitResponse(visitRow);
    expect(general).not.toHaveProperty('diagnosis');
    expect(general).not.toHaveProperty('treatment');
    expect(general).not.toHaveProperty('prescription');
    const billing = toObligationResult(
      {
        id: 'obl-1',
        service_item_ref: 'svc-screening-basic',
        currency_code: 'XOF',
        amount: new Prisma.Decimal('1500.00'),
        payer_ref: 'payer-district-3',
        obligation_state: 'open',
      },
      false,
    );
    expect(JSON.stringify({ general, billing })).not.toContain(DIAGNOSIS);
    expect(JSON.stringify({ general, billing })).not.toContain(PRESCRIPTION);
  });

  it('BPA-CLINICAL D2 BP-HEALTH-BILLING-AC-001: Clinical billing: a health encounter cannot silently charge a payer', async () => {
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
      },
      clinic_visits: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: ENCOUNTER, organization_id: SCHOOL }),
      },
      clinical_service_obligations: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    };
    const catalog: BillingCatalogPort = {
      isApprovedItem: jest.fn().mockResolvedValue(true),
    };
    // No payer authority is configured: the obligation is refused, not charged.
    const service = new ClinicalBillingService(
      asPrisma(prisma),
      catalog,
      new UnconfiguredBillingPayers(),
    );
    const dto = Object.assign(new CreateClinicalObligationDto(), {
      learner_id: LEARNER,
      encounter_id: ENCOUNTER,
      intent_id: D2_INTENT,
      service_item_ref: 'svc-screening-basic',
      currency_code: 'XOF',
      amount: '1500.00',
      payer_ref: 'payer-district-3',
    });
    await expect(
      service.createObligation(TENANT, 'user-finance-1', SCOPE, dto),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.clinical_service_obligations.create).not.toHaveBeenCalled();
  });

  it('BPA-CLINICAL D2 BP-HEALTH-EMERGENCY-ACTION-AC-001: Emergency action: an app alert neither verifies safety nor authorizes a diagnosis/treatment', async () => {
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
      },
      clinical_emergency_actions: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => ({
          id: 'action-d2',
          ...data,
          review_state: 'review_required',
        })),
      },
    };
    const windows: EmergencyWindowPort = {
      currentWindow: jest.fn().mockResolvedValue({ windowId: WINDOW }),
    };
    const service = new ClinicalEmergencyActionService(
      asPrisma(prisma),
      windows,
    );
    const dto = Object.assign(new RecordEmergencyActionDto(), {
      learner_id: LEARNER,
      intent_id: D2_EMERGENCY_INTENT,
      reason: 'Fall in playground; manual first aid given',
      disclosure_scope: 'minimum',
    });
    const result = await service.record(TENANT, ACTOR, SCOPE, dto);
    expect(result).not.toHaveProperty('verified');
    expect(result).not.toHaveProperty('diagnosis');
    expect(result).not.toHaveProperty('treatment');
    expect(result.review_state).toBe('review_required');
  });

  it('BPA-CLINICAL D2 BP-HEALTH-ENCOUNTER-AC-001: Encounter: a general learner profile cannot read diagnoses or clinical free text', async () => {
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue({ id: LEARNER }) },
      clinic_visits: { findMany: jest.fn().mockResolvedValue([visitRow]) },
      clinic_visit_items: {
        findMany: jest.fn().mockResolvedValue([
          { visit_id: ENCOUNTER, kind: 'diagnosis', content: DIAGNOSIS },
          { visit_id: ENCOUNTER, kind: 'prescription', content: PRESCRIPTION },
        ]),
      },
      immunization_records: { findMany: jest.fn().mockResolvedValue([]) },
      student_medical_records: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const service = new HealthProfileService(
      asPrisma(prisma),
      asEncryption({ decrypt: jest.fn((value: string) => value) }),
      new UnconfiguredHealthClinicalRead(),
    );
    const profile = await service.getProfile(
      TENANT,
      LEARNER,
      { tenantWide: true, organizationIds: [] },
      ACTOR,
    );
    const serialised = JSON.stringify(profile);
    expect(serialised).not.toContain(DIAGNOSIS);
    expect(serialised).not.toContain(PRESCRIPTION);
    expect(serialised).not.toContain('headache and fever');
  });

  it('BPA-CLINICAL D2 BP-HEALTH-MEDICATION-ADMINISTER-AC-001: Medication administration: an order is not administration', async () => {
    const prisma = {
      clinical_medication_orders: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      clinical_medication_administrations: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    };
    const policies: MedicationAdministrationPolicyPort = {
      administrationPolicy: jest.fn().mockResolvedValue({
        canAdminister: true,
        requiredChecks: [],
        safeIntervalMinutes: 60,
      }),
    };
    const service = new ClinicalMedicationAdministrationService(
      asPrisma(prisma),
      policies,
    );
    const dto = Object.assign(new RecordMedicationAdministrationDto(), {
      learner_id: LEARNER,
      intent_id: D2_ORDER_INTENT,
      order_version: 1,
      checks: [],
    });
    // A visit or a bare order id is not an administration: no order, no dose.
    await expect(
      service.record(TENANT, ACTOR, SCOPE, GROUP, dto),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      prisma.clinical_medication_administrations.create,
    ).not.toHaveBeenCalled();
    expect(policies.administrationPolicy).not.toHaveBeenCalled();
  });

  it('BPA-CLINICAL D2 BP-HEALTH-MEDICATION-ORDER-AC-001: Medication order: a nurse visit, parent message or prior administration cannot create an order', async () => {
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
      },
      clinical_medication_orders: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    };
    // Only a prescriber holding the medication authority can create an order.
    const prescribers: MedicationPrescriberPort = {
      prescriberHasAuthority: jest.fn().mockResolvedValue(false),
    };
    const service = new ClinicalMedicationOrderService(
      asPrisma(prisma),
      prescribers,
    );
    const dto = Object.assign(new RecordMedicationOrderDto(), {
      learner_id: LEARNER,
      intent_id: D2_ORDER_INTENT,
      medication_ref: 'med-ref-1',
      dose_instruction_ref: 'dose-ref-1',
      safety_review_ref: 'safety-ref-1',
    });
    await expect(
      service.record(TENANT, 'user-nurse-1', SCOPE, dto),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.clinical_medication_orders.create).not.toHaveBeenCalled();
  });

  it('BPA-CLINICAL D2 BP-HEALTH-REFERRAL-AC-001: Referral: a referral cannot publish the whole health record, claim the external clinician received it or', async () => {
    const created: Record<string, unknown>[] = [];
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
      },
      clinical_referrals: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => {
          const row = {
            id: 'ref-d2',
            version_no: 1,
            dispatch_state: 'pending',
            follow_up_state: 'open',
            ...data,
          };
          created.push(row);
          return row;
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const authority: ReferralAuthorityPort = {
      hasIssuingAuthority: jest.fn().mockResolvedValue(true),
      recipientHasAuthority: jest.fn().mockResolvedValue(true),
    };
    const dispatch: ReferralDispatchPort = {
      isConfigured: jest.fn().mockReturnValue(true),
      send: jest.fn().mockResolvedValue('sent'),
    };
    const service = new ClinicalReferralService(
      asPrisma(prisma),
      authority,
      dispatch,
    );
    const dto = Object.assign(new IssueClinicalReferralDto(), {
      learner_id: LEARNER,
      intent_id: D2_REFERRAL_INTENT,
      recipient_ref: 'clinic-ext-7',
      purpose_code: 'specialist-review',
      minimum_summary: 'Requests a specialist vision review.',
    });
    const result = await service.issue(TENANT, ACTOR, SCOPE, dto);
    const projection = (dispatch.send as jest.Mock).mock.calls[0][0];
    expect(Object.keys(projection)).not.toContain('diagnosis');
    expect(Object.keys(projection)).not.toContain('health_record');
    expect(result).toMatchObject({ dispatch_state: 'sent' });
    expect(JSON.stringify(result)).not.toMatch(/received/i);
    expect(created).toHaveLength(1);
  });

  it('BPA-CLINICAL D2 BP-HEALTH-SCREENING-AC-001: Screening: a screening result is not a diagnosis or automatic exclusion', async () => {
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
      },
      clinical_screening_observations: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => ({ id: 'obs-d2', ...data })),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };
    const protocols: ScreeningProtocolPort = {
      approvedUnits: jest.fn().mockResolvedValue(['lines']),
    };
    const consent: ScreeningConsentPort = {
      hasScreeningConsent: jest.fn().mockResolvedValue(null),
    };
    const service = new ClinicalScreeningService(
      asPrisma(prisma),
      consent,
      protocols,
    );
    const dto = Object.assign(new RecordScreeningObservationDto(), {
      learner_id: LEARNER,
      intent_id: D2_SCREEN_INTENT,
      protocol_id: 'vision-snellen',
      protocol_version: 2,
      measured_value: 6,
      measured_unit: 'lines',
    });
    const result = await service.record(TENANT, ACTOR, SCOPE, dto);
    // Missing consent holds the result for review; it never reads as a diagnosis
    // or an exclusion.
    expect(result.review_state).toBe('review_required');
    expect(result.review_reason_codes).toEqual(['consent_missing']);
    expect(result).not.toHaveProperty('diagnosis');
    expect(result).not.toHaveProperty('excluded');
  });
});
