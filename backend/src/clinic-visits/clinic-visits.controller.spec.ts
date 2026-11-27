import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { HealthProfileController } from '../health/health-profile.controller';
import { HealthProfileService } from '../health/health-profile.service';
import {
  HEALTH_CLINICAL_READ_PORT,
  UnconfiguredHealthClinicalRead,
} from '../health/health-clinical-read.port';
import { ClinicalBillingController } from '../clinical-billing/clinical-billing.controller';
import { ClinicalBillingService } from '../clinical-billing/clinical-billing.service';
import {
  CLINICAL_BILLING_CATALOG_PORT,
  CLINICAL_BILLING_DISPATCH_PORT,
  CLINICAL_BILLING_PAYER_PORT,
  UnconfiguredBillingDispatch,
  UnconfiguredBillingPayers,
} from '../clinical-billing/clinical-billing.ports';
import { CreateClinicalObligationDto } from '../clinical-billing/dto/clinical-billing.dto';
import { ClinicalEmergencyController } from '../clinical-emergency/clinical-emergency.controller';
import { ClinicalEmergencyActionService } from '../clinical-emergency/clinical-emergency-action.service';
import {
  EMERGENCY_DISPATCH_PORT,
  EMERGENCY_WINDOW_PORT,
} from '../clinical-emergency/clinical-emergency.ports';
import { RecordEmergencyActionDto } from '../clinical-emergency/dto/record-emergency-action.dto';
import { ClinicalMedicationOrderController } from '../clinical-medication/clinical-medication-orders.controller';
import { ClinicalMedicationAdministrationController } from '../clinical-medication/clinical-medication-administrations.controller';
import { ClinicalMedicationOrderService } from '../clinical-medication/medication-order.service';
import { ClinicalMedicationAdministrationService } from '../clinical-medication/medication-administration.service';
import {
  MEDICATION_ADMINISTRATION_POLICY_PORT,
  MEDICATION_PRESCRIBER_PORT,
} from '../clinical-medication/clinical-medication.ports';
import { RecordMedicationOrderDto } from '../clinical-medication/dto/record-medication-order.dto';
import { RecordMedicationAdministrationDto } from '../clinical-medication/dto/record-medication-administration.dto';
import { ClinicalReferralController } from '../clinical-referrals/clinical-referral.controller';
import { ClinicalReferralService } from '../clinical-referrals/clinical-referral.service';
import {
  REFERRAL_AUTHORITY_PORT,
  REFERRAL_DISPATCH_PORT,
} from '../clinical-referrals/clinical-referral.ports';
import { IssueClinicalReferralDto } from '../clinical-referrals/dto/clinical-referral.dto';
import { ClinicalScreeningController } from '../clinical-screening/clinical-screening.controller';
import { ClinicalScreeningService } from '../clinical-screening/clinical-screening.service';
import {
  SCREENING_CONSENT_PORT,
  SCREENING_PROTOCOL_PORT,
} from '../clinical-screening/clinical-screening.ports';
import { RecordScreeningObservationDto } from '../clinical-screening/dto/screening-observation.dto';
import { Request } from 'express';
import { ClinicVisitsController } from './clinic-visits.controller';
import { ClinicVisitsService } from './clinic-visits.service';
import { AuditService } from '../audit/audit.service';
import { learnerAuditRef } from './clinic-visits-controller.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { VisitStatus } from './dto/create-clinic-visit.dto';
import {
  ClinicVisitPaginationQueryDto,
  ListClinicVisitsQueryDto,
} from './dto/list-clinic-visits-query.dto';

const req = (over: Record<string, unknown> = {}) =>
  ({
    user: { tenant_id: 'tenant-1', sub: 'user-1' },
    organizationScope: {
      tenantWide: false,
      organizationIds: ['school-1'],
    },
    ...over,
  }) as unknown as Request;
const SCHOOL_SCOPE = {
  tenantWide: false,
  organizationIds: ['school-1'],
};

const CONTROLLER_INTENT = '5f0c2a10-0000-4000-8000-0000000000a1';

describe('ClinicVisitsController', () => {
  let controller: ClinicVisitsController;
  let service: jest.Mocked<ClinicVisitsService>;
  let audit: { log: jest.Mock; logAwait: jest.Mock };

  beforeEach(async () => {
    service = {
      create: jest.fn().mockResolvedValue({ id: 'cv-1' }),
      findAll: jest.fn().mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 100, hasMore: false },
      }),
      findByStudent: jest.fn().mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 100, hasMore: false },
      }),
      update: jest.fn().mockResolvedValue({ id: 'cv-1' }),
      remove: jest.fn().mockResolvedValue({ success: true }),
      getStatistics: jest
        .fn()
        .mockResolvedValue({ totalVisits: 0, byComplaint: {}, referrals: 0 }),
    } as unknown as jest.Mocked<ClinicVisitsService>;
    audit = { log: jest.fn(), logAwait: jest.fn() }; // R70: READ audits awaited

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ClinicVisitsController],
      providers: [
        { provide: ClinicVisitsService, useValue: service },
        { provide: AuditService, useValue: audit },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ClinicVisitsController);
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    // R100: the caller id must reach the service too — it is the fallback for
    // attended_by, which clients treat as server-derived and never send. Passing
    // only the tenant is what left online clinic visits unattributed while the
    // offline replay derived the clinician correctly.
    it('passes the caller tenant AND id to the service', async () => {
      await controller.create({ student_id: 's', complaint: 'c' }, req());
      expect(service.create).toHaveBeenCalledWith(
        'tenant-1',
        { student_id: 's', complaint: 'c' },
        'user-1',
        SCHOOL_SCOPE,
      );
    });

    it('throws Forbidden when tenant context is missing', () => {
      // tenantOrThrow runs synchronously before the service promise is created.
      expect(() =>
        controller.create(
          { student_id: 's', complaint: 'c' },
          req({ user: { sub: 'u' } }),
        ),
      ).toThrow(ForbiddenException);
      expect(service.create).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('forwards filters and writes a PII access-audit entry', async () => {
      const query = Object.assign(new ListClinicVisitsQueryDto(), {
        studentId: 'stu-1',
        startDate: '2026-06-01',
        endDate: '2026-06-30',
        attendedBy: 'nurse-1',
        page: 2,
        limit: 25,
      });
      const result = await controller.findAll(req(), query);
      expect(service.findAll).toHaveBeenCalledWith(
        'tenant-1',
        {
          studentId: 'stu-1',
          startDate: '2026-06-01',
          endDate: '2026-06-30',
          attendedBy: 'nurse-1',
          page: 2,
          limit: 25,
        },
        SCHOOL_SCOPE,
      );
      expect(result).toEqual({
        success: true,
        data: [],
        meta: { total: 0, page: 1, limit: 100, hasMore: false },
      });
      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: 'tenant-1',
          userId: 'user-1',
          action: 'READ',
          resourceType: 'ClinicVisit',
          changes: { scope: 'tenant-list' },
        }),
      );
    });

    it('rejects with 401 and audits nothing when sub is absent', async () => {
      const query = new ListClinicVisitsQueryDto();
      await expect(
        (async () =>
          controller.findAll(
            req({ user: { tenant_id: 'tenant-1' } }),
            query,
          ))(),
      ).rejects.toThrow(UnauthorizedException);
      [service, audit].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });
  });

  describe('statistics', () => {
    it('delegates with the date range', async () => {
      await controller.statistics(req(), '2026-06-01', '2026-06-30');
      expect(service.getStatistics).toHaveBeenCalledWith(
        'tenant-1',
        '2026-06-01',
        '2026-06-30',
        SCHOOL_SCOPE,
      );
    });
  });

  describe('findByStudent', () => {
    it('audits the student-history read and delegates', async () => {
      const query = Object.assign(new ClinicVisitPaginationQueryDto(), {
        page: 3,
        limit: 10,
      });
      const result = await controller.findByStudent('stu-1', req(), query);
      expect(service.findByStudent).toHaveBeenCalledWith(
        'tenant-1',
        'stu-1',
        query,
        SCHOOL_SCOPE,
      );
      expect(result).toEqual({
        success: true,
        data: [],
        meta: { total: 0, page: 1, limit: 100, hasMore: false },
      });
      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          resourceId: learnerAuditRef('stu-1'),
          changes: { scope: 'student-history' },
        }),
      );
    });
  });

  describe('update', () => {
    it('delegates to the service with tenant, id, scope and the actor', async () => {
      await controller.update(
        'cv-1',
        { intent_id: CONTROLLER_INTENT, status: VisitStatus.DISCHARGED },
        req(),
      );
      expect(service.update).toHaveBeenCalledWith(
        'tenant-1',
        'cv-1',
        { intent_id: CONTROLLER_INTENT, status: VisitStatus.DISCHARGED },
        SCHOOL_SCOPE,
        'user-1',
      );
    });
  });

  describe('remove', () => {
    it('delegates to the service with tenant, id, the delete intent, scope and the actor', async () => {
      const res = await controller.remove(
        'cv-1',
        { intent_id: CONTROLLER_INTENT },
        req(),
      );
      expect(service.remove).toHaveBeenCalledWith(
        'tenant-1',
        'cv-1',
        CONTROLLER_INTENT,
        SCHOOL_SCOPE,
        'user-1',
      );
      expect(res).toEqual({ success: true });
    });

    it('throws Forbidden without tenant context', () => {
      expect(() =>
        controller.remove(
          'cv-1',
          { intent_id: CONTROLLER_INTENT },
          req({ user: {} }),
        ),
      ).toThrow(ForbiddenException);
    });
  });
});

/**
 * BPA-CLINICAL D4 (features/feature-07-clinical.md): the joined journey through the
 * real controllers, the real services and the real guards' metadata, with only the
 * Prisma store and the authority ports faked.
 */
describe('BPA-CLINICAL D4', () => {
  const SCHOOL = 'school-1';
  const LEARNER = 'stu-1';
  const DX = 'SENTINEL-DIAGNOSIS-D4';
  const RX = 'SENTINEL-PRESCRIPTION-D4';
  const FREE_TEXT = 'SENTINEL-NOTE-D4';
  const D4_INTENT = '5f0c2a10-0000-4000-8000-0000000000d4';
  const ORDER_ID = '33333333-3333-4333-8333-333333333333';
  const learnerRow = { id: LEARNER, organization_id: SCHOOL };
  const calls = (fn: unknown) => (fn as jest.Mock).mock.calls.length;

  async function compile<C>(
    controller: new (...args: never[]) => C,
    providers: object[],
  ): Promise<C> {
    const module = await Test.createTestingModule({
      controllers: [controller],
      providers,
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    return module.get(controller);
  }

  it('BP-CLINICAL-CARE-BOUNDARY-AC-001: Care boundary: a general learner profile and clinic billing request cannot reveal diagnosis/medication reason', async () => {
    const visit = {
      id: 'cv-d4',
      tenant_id: 'tenant-1',
      organization_id: SCHOOL,
      student_id: LEARNER,
      version_no: 1,
      visit_date: new Date('2026-06-04T00:00:00.000Z'),
      visit_time: new Date('1970-01-01T09:30:00.000Z'),
      complaint: 'Headache',
      diagnosis: DX,
      treatment: DX,
      prescription: RX,
      temperature: null,
      blood_pressure: null,
      weight: null,
      referred_to: null,
      return_to_class: true,
      attended_by: 'user-1',
      notes: FREE_TEXT,
      status: 'observation',
      deleted_at: null,
      created_at: new Date('2026-06-04T10:00:00.000Z'),
      updated_at: new Date('2026-06-04T10:00:00.000Z'),
    };
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue(learnerRow) },
      clinic_visits: {
        findMany: jest.fn().mockResolvedValue([visit]),
        count: jest.fn().mockResolvedValue(1),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    };
    const audit = { log: jest.fn(), logAwait: jest.fn() };
    const controller = await compile(ClinicVisitsController, [
      ClinicVisitsService,
      { provide: PrismaService, useValue: prisma },
      { provide: AuditService, useValue: audit },
    ]);
    const res = await controller.findByStudent(
      '11111111-1111-4111-8111-111111111111',
      req(),
      Object.assign(new ClinicVisitPaginationQueryDto(), {}),
    );
    // The visit history never carries the diagnosis, treatment or prescription.
    expect(JSON.stringify(res)).not.toContain(DX);
    expect(JSON.stringify(res)).not.toContain(RX);
    // The billing route for the same encounter answers with no clinical field.
    const billingStore = {
      students: prisma.students,
      clinic_visits: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'cv-d4', organization_id: SCHOOL }),
      },
      clinical_service_obligations: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }: { data: object }) => ({
          id: 'obl-d4',
          obligation_state: 'open',
          ...data,
        })),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const billing = await compile(ClinicalBillingController, [
      ClinicalBillingService,
      { provide: PrismaService, useValue: billingStore },
      {
        provide: CLINICAL_BILLING_CATALOG_PORT,
        useValue: { isApprovedItem: jest.fn().mockResolvedValue(true) },
      },
      {
        provide: CLINICAL_BILLING_PAYER_PORT,
        useValue: { payerHasAuthority: jest.fn().mockResolvedValue(true) },
      },
      {
        provide: CLINICAL_BILLING_DISPATCH_PORT,
        useValue: { dispatch: jest.fn().mockResolvedValue('indeterminate') },
      },
    ]);
    const obligation = await billing.create(
      Object.assign(new CreateClinicalObligationDto(), {
        learner_id: LEARNER,
        encounter_id: 'cv-d4',
        intent_id: D4_INTENT,
        service_item_ref: 'svc-screening-basic',
        currency_code: 'XOF',
        amount: '1500.00',
        payer_ref: 'payer-district-3',
      }),
      req(),
    );
    expect(JSON.stringify(obligation)).not.toContain(DX);
    expect(JSON.stringify(obligation)).not.toContain(FREE_TEXT);
    for (const key of ['diagnosis', 'treatment', 'prescription', 'complaint']) {
      expect(obligation).not.toHaveProperty(key);
    }
  });

  it('BP-HEALTH-BILLING-AC-001: Clinical billing: a health encounter cannot silently charge a payer', async () => {
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue(learnerRow) },
      clinic_visits: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'cv-d4', organization_id: SCHOOL }),
      },
      clinical_service_obligations: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    };
    const controller = await compile(ClinicalBillingController, [
      ClinicalBillingService,
      { provide: PrismaService, useValue: prisma },
      {
        provide: CLINICAL_BILLING_CATALOG_PORT,
        useValue: { isApprovedItem: jest.fn().mockResolvedValue(true) },
      },
      {
        provide: CLINICAL_BILLING_PAYER_PORT,
        useClass: UnconfiguredBillingPayers,
      },
      {
        provide: CLINICAL_BILLING_DISPATCH_PORT,
        useClass: UnconfiguredBillingDispatch,
      },
    ]);
    const dto = Object.assign(new CreateClinicalObligationDto(), {
      learner_id: LEARNER,
      encounter_id: 'cv-d4',
      intent_id: D4_INTENT,
      service_item_ref: 'svc-screening-basic',
      currency_code: 'XOF',
      amount: '1500.00',
      payer_ref: 'payer-district-3',
    });
    // With no payer authority the route refuses and writes no obligation.
    await expect(controller.create(dto, req())).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(calls(prisma.clinical_service_obligations.create)).toBe(0);
  });

  it('BP-HEALTH-EMERGENCY-ACTION-AC-001: Emergency action: an app alert neither verifies safety nor authorizes a diagnosis/treatment', async () => {
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue(learnerRow) },
      clinical_emergency_actions: {
        findFirst: jest.fn().mockResolvedValue(null),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn(async ({ data }: { data: object }) => ({
          id: 'action-d4',
          review_state: 'review_required',
          ...data,
        })),
      },
    };
    const window = { currentWindow: jest.fn().mockResolvedValue(null) };
    const controller = await compile(ClinicalEmergencyController, [
      ClinicalEmergencyActionService,
      { provide: PrismaService, useValue: prisma },
      { provide: EMERGENCY_WINDOW_PORT, useValue: window },
      {
        provide: EMERGENCY_DISPATCH_PORT,
        useValue: { dispatch: jest.fn().mockResolvedValue('refused') },
      },
    ]);
    const dto = Object.assign(new RecordEmergencyActionDto(), {
      learner_id: LEARNER,
      intent_id: D4_INTENT,
      reason: 'Fall in playground; manual first aid given',
      disclosure_scope: 'minimum',
    });
    // No current window: refused, nothing recorded.
    await expect(controller.record(dto, req())).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(calls(prisma.clinical_emergency_actions.create)).toBe(0);
    // With a window the action is recorded for review and claims nothing about
    // safety, diagnosis or treatment.
    window.currentWindow.mockResolvedValue({ windowId: 'w-d4' });
    const res = await controller.record(dto, req());
    expect(res.review_state).toBe('review_required');
    for (const key of ['verified', 'safe', 'diagnosis', 'treatment']) {
      expect(res).not.toHaveProperty(key);
    }
  });

  it('BP-HEALTH-ENCOUNTER-AC-001: Encounter: a general learner profile cannot read diagnoses or clinical free text', async () => {
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue(learnerRow) },
      clinic_visits: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'cv-d4',
            tenant_id: 'tenant-1',
            organization_id: SCHOOL,
            student_id: LEARNER,
            visit_date: new Date('2026-06-04T00:00:00.000Z'),
            visit_time: new Date('1970-01-01T09:30:00.000Z'),
            complaint: FREE_TEXT,
            notes: FREE_TEXT,
            temperature: null,
            weight: null,
            blood_pressure: null,
            referred_to: null,
            return_to_class: true,
            attended_by: 'user-1',
            status: 'observation',
            created_at: new Date('2026-06-04T10:00:00.000Z'),
            updated_at: new Date('2026-06-04T10:00:00.000Z'),
          },
        ]),
      },
      clinic_visit_items: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { visit_id: 'cv-d4', kind: 'diagnosis', content: DX },
          ]),
      },
      immunization_records: { findMany: jest.fn().mockResolvedValue([]) },
      student_medical_records: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const controller = await compile(HealthProfileController, [
      HealthProfileService,
      { provide: PrismaService, useValue: prisma },
      { provide: EncryptionService, useValue: { decrypt: (v: string) => v } },
      {
        provide: HEALTH_CLINICAL_READ_PORT,
        useClass: UnconfiguredHealthClinicalRead,
      },
      {
        provide: AuditService,
        useValue: { log: jest.fn(), logAwait: jest.fn() },
      },
    ]);
    const profile = await controller.getProfile(
      '11111111-1111-4111-8111-111111111111',
      req(),
    );
    expect(JSON.stringify(profile)).not.toContain(DX);
    expect(JSON.stringify(profile)).not.toContain(FREE_TEXT);
    expect(profile.clinical_content_withheld).toBe(true);
    expect(calls(prisma.clinic_visit_items.findMany)).toBe(0);
  });

  it('BP-HEALTH-MEDICATION-ADMINISTER-AC-001: Medication administration: an order is not administration', async () => {
    const prisma = {
      clinical_medication_orders: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      clinical_medication_administrations: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    };
    const policy = {
      administrationPolicy: jest.fn().mockResolvedValue({
        canAdminister: true,
        requiredChecks: [],
        safeIntervalMinutes: 60,
      }),
    };
    const controller = await compile(
      ClinicalMedicationAdministrationController,
      [
        ClinicalMedicationAdministrationService,
        { provide: PrismaService, useValue: prisma },
        { provide: MEDICATION_ADMINISTRATION_POLICY_PORT, useValue: policy },
      ],
    );
    const dto = Object.assign(new RecordMedicationAdministrationDto(), {
      learner_id: LEARNER,
      intent_id: D4_INTENT,
      order_version: 1,
      checks: [],
    });
    // No order, no administration: the route answers not-found and never records a dose.
    await expect(
      controller.record(ORDER_ID, dto, req()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(calls(prisma.clinical_medication_administrations.create)).toBe(0);
    expect(calls(policy.administrationPolicy)).toBe(0);
  });

  it('BP-HEALTH-MEDICATION-ORDER-AC-001: Medication order: a nurse visit, parent message or prior administration cannot create an order', async () => {
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue(learnerRow) },
      clinical_medication_orders: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    };
    const prescribers = {
      prescriberHasAuthority: jest.fn().mockResolvedValue(false),
    };
    const controller = await compile(ClinicalMedicationOrderController, [
      ClinicalMedicationOrderService,
      { provide: PrismaService, useValue: prisma },
      { provide: MEDICATION_PRESCRIBER_PORT, useValue: prescribers },
    ]);
    const dto = Object.assign(new RecordMedicationOrderDto(), {
      learner_id: LEARNER,
      intent_id: D4_INTENT,
      medication_ref: 'med-ref-1',
      dose_instruction_ref: 'dose-ref-1',
      safety_review_ref: 'safety-ref-1',
    });
    await expect(controller.record(dto, req())).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(calls(prisma.clinical_medication_orders.create)).toBe(0);
    // A prescriber holding authority creates one order bound to that actor.
    prescribers.prescriberHasAuthority.mockResolvedValue(true);
    prisma.clinical_medication_orders.create.mockResolvedValue({
      id: 'order-d4',
      order_group_id: 'group-d4',
      version_no: 1,
      medication_ref: 'med-ref-1',
      dose_instruction_ref: 'dose-ref-1',
      safety_review_ref: 'safety-ref-1',
    });
    const res = await controller.record(dto, req());
    expect(res).toMatchObject({ version_no: 1, replayed: false });
    expect(prisma.clinical_medication_orders.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 'tenant-1',
        organization_id: SCHOOL,
        prescriber_actor_id: 'user-1',
      }),
    });
  });

  it('BP-HEALTH-REFERRAL-AC-001: Referral: a referral cannot publish the whole health record, claim the external clinician received it or', async () => {
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue(learnerRow) },
      clinical_referrals: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }: { data: object }) => ({
          id: 'ref-d4',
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
    const controller = await compile(ClinicalReferralController, [
      ClinicalReferralService,
      { provide: PrismaService, useValue: prisma },
      {
        provide: REFERRAL_AUTHORITY_PORT,
        useValue: {
          hasIssuingAuthority: jest.fn().mockResolvedValue(true),
          recipientHasAuthority: jest.fn().mockResolvedValue(true),
        },
      },
      { provide: REFERRAL_DISPATCH_PORT, useValue: dispatch },
    ]);
    const res = await controller.issue(
      Object.assign(new IssueClinicalReferralDto(), {
        learner_id: LEARNER,
        intent_id: D4_INTENT,
        recipient_ref: 'clinic-ext-7',
        purpose_code: 'specialist-review',
        minimum_summary: 'Requests a specialist vision review.',
      }),
      req(),
    );
    // Only the minimum projection leaves; dispatch outcome and follow-up are
    // separate states and the answer never claims the clinician received it.
    const sent = Object.keys(dispatch.send.mock.calls[0][0]);
    expect(sent).not.toContain('diagnosis');
    expect(sent).not.toContain('health_record');
    expect(res).toMatchObject({ dispatch_state: 'sent' });
    expect(JSON.stringify(res)).not.toMatch(/received/i);
  });

  it('BP-HEALTH-SCREENING-AC-001: Screening: a screening result is not a diagnosis or automatic exclusion', async () => {
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue(learnerRow) },
      clinical_screening_observations: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }: { data: object }) => ({
          id: 'obs-d4',
          ...data,
        })),
      },
    };
    const controller = await compile(ClinicalScreeningController, [
      ClinicalScreeningService,
      { provide: PrismaService, useValue: prisma },
      {
        provide: SCREENING_CONSENT_PORT,
        useValue: { hasScreeningConsent: jest.fn().mockResolvedValue(null) },
      },
      {
        provide: SCREENING_PROTOCOL_PORT,
        useValue: { approvedUnits: jest.fn().mockResolvedValue(['lines']) },
      },
    ]);
    const res = await controller.record(
      Object.assign(new RecordScreeningObservationDto(), {
        learner_id: LEARNER,
        intent_id: D4_INTENT,
        protocol_id: 'vision-snellen',
        protocol_version: 2,
        measured_value: 6,
        measured_unit: 'lines',
      }),
      req(),
    );
    // Without consent the result waits for review; it is never a diagnosis or an exclusion.
    expect(res.review_state).toBe('review_required');
    expect(res).not.toHaveProperty('diagnosis');
    expect(res).not.toHaveProperty('excluded');
  });
});
