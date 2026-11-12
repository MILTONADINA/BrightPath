import { ConflictException } from '@nestjs/common';
import { ClinicalBillingService } from './clinical-billing.service';
import {
  UnconfiguredBillingCatalog,
  UnconfiguredBillingPayers,
  type BillingCatalogPort,
  type BillingPayerPort,
} from './clinical-billing.ports';
import { CreateClinicalObligationDto } from './dto/clinical-billing.dto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Row `clinical-billing.helper:canonicalAmount` (FR-011, US-07.8). The helper is
 * wired through ClinicalBillingService.createObligation: the amount in the
 * response and in the effect digest is the canonical two-decimal string, so a
 * replay written as "120.00" of an intent first sent as "120" is a replay, not a
 * conflict, and a different amount still conflicts.
 */

const asPrisma = (value: object) => value as PrismaService;

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const ACTOR = 'user-finance-1';
const LEARNER = 'stu-a';
const ENCOUNTER = 'visit-1';
const PAYER = 'payer-district-3';
const ITEM = 'svc-screening-basic';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

const dto = (over: Partial<CreateClinicalObligationDto> = {}) =>
  Object.assign(new CreateClinicalObligationDto(), {
    learner_id: LEARNER,
    encounter_id: ENCOUNTER,
    intent_id: '12121212-1212-4121-8121-121212121212',
    service_item_ref: ITEM,
    currency_code: 'XOF',
    amount: '120',
    payer_ref: PAYER,
    ...over,
  });

describe('clinical-billing.helper:canonicalAmount', () => {
  let rows: Record<string, unknown>[];
  let prisma: {
    students: { findFirst: jest.Mock };
    clinic_visits: { findFirst: jest.Mock };
    clinical_service_obligations: { findFirst: jest.Mock; create: jest.Mock };
  };
  let service: ClinicalBillingService;

  beforeEach(() => {
    rows = [];
    prisma = {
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
        findFirst: jest.fn(
          async ({ where }: { where: Record<string, unknown> }) =>
            rows.find((r) => r.intent_id === where.intent_id) ?? null,
        ),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const row = {
            id: `obl-${rows.length + 1}`,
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
    const catalog: BillingCatalogPort = {
      isApprovedItem: jest.fn().mockResolvedValue(true),
    };
    const payers: BillingPayerPort = {
      payerHasAuthority: jest.fn().mockResolvedValue(true),
    };
    service = new ClinicalBillingService(asPrisma(prisma), catalog, payers);
  });

  it('returns and stores the amount as a two-decimal string', async () => {
    const whole = await service.createObligation(
      TENANT,
      ACTOR,
      SCOPE,
      dto({ amount: '120' }),
    );
    const fraction = await service.createObligation(
      TENANT,
      ACTOR,
      SCOPE,
      dto({
        amount: '0.1',
        intent_id: '13131313-1313-4131-8131-131313131313',
      }),
    );
    expect(whole).toMatchObject({ amount: '120.00', replayed: false });
    expect(fraction).toMatchObject({ amount: '0.10', replayed: false });
  });

  it('a replay written with the canonical amount is a replay, not a conflict', async () => {
    await service.createObligation(
      TENANT,
      ACTOR,
      SCOPE,
      dto({ amount: '120' }),
    );
    const replay = await service.createObligation(
      TENANT,
      ACTOR,
      SCOPE,
      dto({ amount: '120.00' }),
    );
    expect(replay).toMatchObject({ amount: '120.00', replayed: true });
    expect(prisma.clinical_service_obligations.create).toHaveBeenCalledTimes(1);
  });

  it('a reused intent for a different canonical amount conflicts and writes nothing', async () => {
    await service.createObligation(
      TENANT,
      ACTOR,
      SCOPE,
      dto({ amount: '120' }),
    );
    await expect(
      service.createObligation(TENANT, ACTOR, SCOPE, dto({ amount: '120.01' })),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.clinical_service_obligations.create).toHaveBeenCalledTimes(1);
  });

  it('with the default unconfigured ports the amount path is never reached', async () => {
    const denied = new ClinicalBillingService(
      asPrisma(prisma),
      new UnconfiguredBillingCatalog(),
      new UnconfiguredBillingPayers(),
    );
    await expect(
      denied.createObligation(TENANT, ACTOR, SCOPE, dto()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.clinical_service_obligations.create).not.toHaveBeenCalled();
  });
});
