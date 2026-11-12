import { ConflictException } from '@nestjs/common';
import { ClinicalReferralController } from '../clinical-referrals/clinical-referral.controller';
import { ClinicalReferralService } from '../clinical-referrals/clinical-referral.service';
import type {
  ReferralAuthorityPort,
  ReferralDispatchPort,
} from '../clinical-referrals/clinical-referral.ports';
import {
  IssueClinicalReferralDto,
  UpdateClinicalReferralDto,
} from '../clinical-referrals/dto/clinical-referral.dto';
import { ClinicalBillingController } from '../clinical-billing/clinical-billing.controller';
import { ClinicalBillingService } from '../clinical-billing/clinical-billing.service';
import {
  UnconfiguredBillingCatalog,
  UnconfiguredBillingPayers,
  type BillingCatalogPort,
  type BillingPayerPort,
} from '../clinical-billing/clinical-billing.ports';
import { CreateClinicalObligationDto } from '../clinical-billing/dto/clinical-billing.dto';
import {
  CLINICAL_EFFECT_CARDINALITY_KEY,
  effectDigest,
  ZERO_OR_ONE,
} from './clinical-effect.contract';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-011 (INV-CONC-002, INV-CONC-008, INV-CONC-014) behaviour spec. Every mutating
 * referral and obligation operation declares ZERO_OR_ONE, binds its intent to the
 * operation, actor, school and effect content, and an indeterminate referral
 * dispatch is not repeated until reconciled.
 */

const asPrisma = (value: object) => value as PrismaService;

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const LEARNER = 'stu-a';
const ENCOUNTER = 'visit-1';
const NURSE = 'user-nurse-1';
const OTHER_NURSE = 'user-nurse-2';
const INTENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const INTENT_2 = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const INTENT_3 = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };
const RECIPIENT = 'clinic-ext-7';

const issueDto = (over: Partial<IssueClinicalReferralDto> = {}) =>
  Object.assign(new IssueClinicalReferralDto(), {
    learner_id: LEARNER,
    intent_id: INTENT,
    recipient_ref: RECIPIENT,
    purpose_code: 'specialist-review',
    minimum_summary: 'Requests a specialist vision review.',
    ...over,
  });

const updateDto = (over: Partial<UpdateClinicalReferralDto> = {}) =>
  Object.assign(new UpdateClinicalReferralDto(), {
    intent_id: INTENT_2,
    base_version_no: 1,
    recipient_ref: RECIPIENT,
    purpose_code: 'specialist-review',
    minimum_summary: 'Requests a specialist vision review, urgent.',
    ...over,
  });

type Row = Record<string, unknown>;
const matches = (row: Row, where: Row) =>
  Object.entries(where).every(([k, v]) => row[k] === v);

describe('FR-011 clinical effect contract', () => {
  describe('digest', () => {
    const binding = {
      tenantId: TENANT,
      organizationId: SCHOOL,
      actorId: NURSE,
      intentId: INTENT,
    };

    it('FR-011 the digest is stable and independent of key order', () => {
      const a = effectDigest('op', binding, { x: '1', y: 2 });
      const b = effectDigest('op', binding, { y: 2, x: '1' });
      expect(a).toBe(b);
      expect(a).toMatch(/^[0-9a-f]{64}$/);
    });

    it('FR-011 the digest binds the operation, actor, school, intent and content', () => {
      const base = effectDigest('op', binding, { x: '1' });
      expect(effectDigest('other-op', binding, { x: '1' })).not.toBe(base);
      expect(
        effectDigest('op', { ...binding, actorId: OTHER_NURSE }, { x: '1' }),
      ).not.toBe(base);
      expect(
        effectDigest(
          'op',
          { ...binding, organizationId: 'school-b' },
          { x: '1' },
        ),
      ).not.toBe(base);
      expect(
        effectDigest('op', { ...binding, intentId: INTENT_3 }, { x: '1' }),
      ).not.toBe(base);
      expect(effectDigest('op', binding, { x: '2' })).not.toBe(base);
    });
  });

  describe('declared cardinality', () => {
    it('FR-011 referral issue and update and obligation create declare ZERO_OR_ONE', () => {
      for (const fn of [
        ClinicalReferralController.prototype.issue,
        ClinicalReferralController.prototype.update,
        ClinicalBillingController.prototype.create,
      ]) {
        expect(Reflect.getMetadata(CLINICAL_EFFECT_CARDINALITY_KEY, fn)).toBe(
          ZERO_OR_ONE,
        );
      }
    });
  });

  describe('referral effects', () => {
    let rows: Row[];
    let prisma: {
      students: { findFirst: jest.Mock };
      clinical_referrals: {
        findFirst: jest.Mock;
        create: jest.Mock;
        updateMany: jest.Mock;
      };
    };
    let dispatch: { isConfigured: jest.Mock; send: jest.Mock };
    let service: ClinicalReferralService;

    beforeEach(() => {
      rows = [];
      prisma = {
        students: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
        },
        clinical_referrals: {
          findFirst: jest.fn(async ({ where }) => {
            return rows.find((r) => matches(r, where)) ?? null;
          }),
          create: jest.fn(async ({ data }) => {
            const row = {
              id: `ref-${rows.length + 1}`,
              version_no: 1,
              dispatch_state: 'pending',
              follow_up_state: 'open',
              ...data,
            };
            rows.push(row);
            return row;
          }),
          updateMany: jest.fn(async ({ where, data }) => {
            const hit = rows.filter((r) => matches(r, where));
            hit.forEach((r) => Object.assign(r, data));
            return { count: hit.length };
          }),
        },
      };
      dispatch = {
        isConfigured: jest.fn().mockReturnValue(true),
        send: jest.fn().mockResolvedValue('sent'),
      };
      const authority = {
        hasIssuingAuthority: jest.fn().mockResolvedValue(true),
        recipientHasAuthority: jest.fn().mockResolvedValue(true),
      };
      service = new ClinicalReferralService(
        asPrisma(prisma),
        authority as ReferralAuthorityPort,
        dispatch as ReferralDispatchPort,
      );
    });

    it('FR-011 a replayed intent by another nurse conflicts, even with identical content', async () => {
      await service.issue(TENANT, NURSE, SCOPE, issueDto());
      await expect(
        service.issue(TENANT, OTHER_NURSE, SCOPE, issueDto()),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(dispatch.send).toHaveBeenCalledTimes(1);
    });

    it('FR-011 an unknown dispatch outcome is not repeated: the replay returns the stored row and sends nothing', async () => {
      dispatch.send.mockRejectedValueOnce(new Error('timeout'));
      const first = await service.issue(TENANT, NURSE, SCOPE, issueDto());
      expect(first.dispatch_state).toBe('outcome_unknown');
      const replay = await service.issue(TENANT, NURSE, SCOPE, issueDto());
      expect(replay).toMatchObject({
        dispatch_state: 'outcome_unknown',
        replayed: true,
      });
      expect(dispatch.send).toHaveBeenCalledTimes(1);
    });

    it('FR-011 an unreconciled outcome refuses a new change: no write and no dispatch', async () => {
      dispatch.send.mockRejectedValueOnce(new Error('timeout'));
      const issued = await service.issue(TENANT, NURSE, SCOPE, issueDto());
      // The issue step itself records the outcome; count only writes after it.
      prisma.clinical_referrals.updateMany.mockClear();
      await expect(
        service.update(TENANT, NURSE, SCOPE, issued.id, updateDto()),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.clinical_referrals.updateMany).not.toHaveBeenCalled();
      expect(dispatch.send).toHaveBeenCalledTimes(1);
      expect(rows[0].dispatch_state).toBe('outcome_unknown');
    });

    it('FR-011 an update replay with the same intent and content matches the stored digest', async () => {
      const issued = await service.issue(TENANT, NURSE, SCOPE, issueDto());
      const updated = await service.update(
        TENANT,
        NURSE,
        SCOPE,
        issued.id,
        updateDto(),
      );
      const replay = await service.update(
        TENANT,
        NURSE,
        SCOPE,
        issued.id,
        updateDto(),
      );
      expect(replay).toMatchObject({ version_no: 2, replayed: true });
      expect(updated.version_no).toBe(2);
      expect(dispatch.send).toHaveBeenCalledTimes(2);
    });
  });

  describe('obligation effects', () => {
    it('FR-011 an obligation replayed by another actor conflicts before any second row is written', async () => {
      const rows: Row[] = [];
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
          findFirst: jest.fn(async ({ where }) => {
            return rows.find((r) => matches(r, where)) ?? null;
          }),
          create: jest.fn(async ({ data }) => {
            const row = {
              id: 'obl-1',
              obligation_state: 'open',
              amount: { toString: () => String(data.amount) },
              ...data,
            };
            rows.push(row);
            return row;
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      const approved = { isApprovedItem: jest.fn().mockResolvedValue(true) };
      const payers = { payerHasAuthority: jest.fn().mockResolvedValue(true) };
      const service = new ClinicalBillingService(
        asPrisma(prisma),
        approved as BillingCatalogPort,
        payers as BillingPayerPort,
      );
      const dto = Object.assign(new CreateClinicalObligationDto(), {
        learner_id: LEARNER,
        encounter_id: ENCOUNTER,
        intent_id: INTENT,
        service_item_ref: 'svc-screening-basic',
        currency_code: 'XOF',
        amount: '1500.00',
        payer_ref: 'payer-district-3',
      });
      await service.createObligation(TENANT, NURSE, SCOPE, dto);
      await expect(
        service.createObligation(TENANT, OTHER_NURSE, SCOPE, dto),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.clinical_service_obligations.create).toHaveBeenCalledTimes(
        1,
      );
    });

    it('FR-011 unconfigured billing ports refuse before any obligation row is written', async () => {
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
      const service = new ClinicalBillingService(
        asPrisma(prisma),
        new UnconfiguredBillingCatalog(),
        new UnconfiguredBillingPayers(),
      );
      const dto = Object.assign(new CreateClinicalObligationDto(), {
        learner_id: LEARNER,
        encounter_id: ENCOUNTER,
        intent_id: INTENT,
        service_item_ref: 'svc-screening-basic',
        currency_code: 'XOF',
        amount: '1500.00',
        payer_ref: 'payer-district-3',
      });
      await expect(
        service.createObligation(TENANT, NURSE, SCOPE, dto),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.clinical_service_obligations.create).not.toHaveBeenCalled();
    });
  });
});
