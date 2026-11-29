import { ConflictException, NotFoundException } from '@nestjs/common';
import { validate, getMetadataStorage } from 'class-validator';
import { Prisma } from '@prisma/client';
import { ClinicalBillingController } from './clinical-billing.controller';
import { ClinicalBillingService } from './clinical-billing.service';
import {
  UnconfiguredBillingCatalog,
  UnconfiguredBillingPayers,
  type BillingCatalogPort,
  type BillingPayerPort,
} from './clinical-billing.ports';
import { CreateClinicalObligationDto } from './dto/clinical-billing.dto';
import { RELEASE_OPERATION_DISABLED_KEY } from '../common/decorators/release-operation-disabled.decorator';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * US-07.8 (BP-HEALTH-BILLING-001) behaviour spec. A financial obligation is created
 * from a clinical service only for a learner and encounter in the actor school, with
 * an approved item and currency and current payer authority. Nothing is charged
 * otherwise. The routes are release-gated (FR-009).
 */

// Widening the mock to object keeps the cast a narrowing one, not a double cast.
const asPrisma = (value: object) => value as PrismaService;

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const ACTOR = 'user-finance-1';
const LEARNER = 'stu-a';
const ENCOUNTER = 'visit-1';
const PAYER = 'payer-district-3';
const ITEM = 'svc-screening-basic';
const INTENT = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const INTENT_2 = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

const dto = (over: Partial<CreateClinicalObligationDto> = {}) =>
  Object.assign(new CreateClinicalObligationDto(), {
    learner_id: LEARNER,
    encounter_id: ENCOUNTER,
    intent_id: INTENT,
    service_item_ref: ITEM,
    currency_code: 'XOF',
    amount: '1500.00',
    payer_ref: PAYER,
    ...over,
  });

type Row = Record<string, unknown>;

/** Equality-filter store: every where key must match the row exactly. */
const matches = (row: Row, where: Row) =>
  Object.entries(where).every(([k, v]) => row[k] === v);

describe('US-07.8 clinical-service obligation', () => {
  let rows: Row[];
  let prisma: {
    students: { findFirst: jest.Mock };
    clinic_visits: { findFirst: jest.Mock };
    clinical_service_obligations: {
      findFirst: jest.Mock;
      create: jest.Mock;
      updateMany: jest.Mock;
    };
  };
  let catalog: { isApprovedItem: jest.Mock };
  let payers: { payerHasAuthority: jest.Mock };
  let service: ClinicalBillingService;

  const build = (c: BillingCatalogPort, p: BillingPayerPort) =>
    new ClinicalBillingService(asPrisma(prisma), c, p);

  beforeEach(() => {
    rows = [];
    prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
      },
      clinic_visits: {
        findFirst: jest.fn().mockResolvedValue({
          id: ENCOUNTER,
          organization_id: SCHOOL,
        }),
      },
      clinical_service_obligations: {
        findFirst: jest.fn(async ({ where }) => {
          return rows.find((r) => matches(r, where)) ?? null;
        }),
        create: jest.fn(async ({ data }) => {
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
    catalog = { isApprovedItem: jest.fn().mockResolvedValue(true) };
    payers = { payerHasAuthority: jest.fn().mockResolvedValue(true) };
    service = build(catalog as BillingCatalogPort, payers as BillingPayerPort);
  });

  it('US-07.8 the obligation route is release-gated, so no success path is reachable', () => {
    expect(
      Reflect.getMetadata(
        RELEASE_OPERATION_DISABLED_KEY,
        ClinicalBillingController,
      ),
    ).toBe('clinical-billing');
  });

  it('US-07.8 a learner outside the actor school answers as not found and nothing is written', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: LEARNER,
      organization_id: OTHER_SCHOOL,
    });
    await expect(
      service.createObligation(TENANT, ACTOR, SCOPE, dto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.clinical_service_obligations.create).not.toHaveBeenCalled();
  });

  it("US-07.8 an encounter that is not this learner's is not found, so nothing is charged", async () => {
    prisma.clinic_visits.findFirst.mockResolvedValue(null);
    await expect(
      service.createObligation(TENANT, ACTOR, SCOPE, dto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.clinical_service_obligations.create).not.toHaveBeenCalled();
  });

  it('US-07.8 the encounter lookup is scoped to tenant, learner and live row', async () => {
    await service.createObligation(TENANT, ACTOR, SCOPE, dto());
    expect(prisma.clinic_visits.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: ENCOUNTER,
          tenant_id: TENANT,
          student_id: LEARNER,
          deleted_at: null,
          restricted_at: null,
        },
      }),
    );
  });

  it('US-07.8 with no approved item for the currency nothing is charged', async () => {
    catalog.isApprovedItem.mockResolvedValue(false);
    await expect(
      service.createObligation(TENANT, ACTOR, SCOPE, dto()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.clinical_service_obligations.create).not.toHaveBeenCalled();
  });

  it('US-07.8 with no payer authority nothing is charged', async () => {
    payers.payerHasAuthority.mockResolvedValue(false);
    await expect(
      service.createObligation(TENANT, ACTOR, SCOPE, dto()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.clinical_service_obligations.create).not.toHaveBeenCalled();
  });

  it('US-07.8 with the default unconfigured ports nothing is charged', async () => {
    const closed = build(
      new UnconfiguredBillingCatalog(),
      new UnconfiguredBillingPayers(),
    );
    await expect(
      closed.createObligation(TENANT, ACTOR, SCOPE, dto()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.clinical_service_obligations.create).not.toHaveBeenCalled();
  });

  it('US-07.8 an approved item, currency and payer create one open obligation with minimum fields', async () => {
    const result = await service.createObligation(TENANT, ACTOR, SCOPE, dto());
    expect(prisma.clinical_service_obligations.create).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      id: 'obl-1',
      service_item_ref: ITEM,
      currency_code: 'XOF',
      amount: '1500.00',
      payer_ref: PAYER,
      obligation_state: 'open',
      dispatch_state: 'indeterminate',
      replayed: false,
    });
    expect(result).not.toHaveProperty('encounter_id');
    expect(result).not.toHaveProperty('learner_id');
  });

  it('US-07.8 a replayed intent returns the original obligation and writes nothing', async () => {
    await service.createObligation(TENANT, ACTOR, SCOPE, dto());
    const replay = await service.createObligation(TENANT, ACTOR, SCOPE, dto());
    expect(replay).toMatchObject({ id: 'obl-1', replayed: true });
    expect(prisma.clinical_service_obligations.create).toHaveBeenCalledTimes(1);
  });

  it('US-07.8 a reused intent for a different amount conflicts and writes nothing', async () => {
    await service.createObligation(TENANT, ACTOR, SCOPE, dto());
    await expect(
      service.createObligation(
        TENANT,
        ACTOR,
        SCOPE,
        dto({ amount: '2000.00' }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.clinical_service_obligations.create).toHaveBeenCalledTimes(1);
  });

  it('US-07.8 a new intent for the same encounter is a new obligation, not an overwrite', async () => {
    await service.createObligation(TENANT, ACTOR, SCOPE, dto());
    const second = await service.createObligation(
      TENANT,
      ACTOR,
      SCOPE,
      dto({ intent_id: INTENT_2 }),
    );
    expect(second).toMatchObject({ id: 'obl-2', replayed: false });
    expect(rows).toHaveLength(2);
  });

  it('US-07.8 the request DTO carries no diagnosis, treatment or free-text clinical field', () => {
    const fields = [
      ...new Set(
        getMetadataStorage()
          .getTargetValidationMetadatas(
            CreateClinicalObligationDto,
            '',
            true,
            false,
          )
          .map((m) => m.propertyName),
      ),
    ].sort();
    expect(fields).toEqual(
      [
        'amount',
        'currency_code',
        'encounter_id',
        'intent_id',
        'learner_id',
        'payer_ref',
        'service_item_ref',
      ].sort(),
    );
  });

  it('US-07.8 the amount is a decimal string: zero, floats and exponents are refused', async () => {
    const check = async (amount: string) => {
      const errors = await validate(dto({ amount }));
      return errors.some((e) => e.property === 'amount');
    };
    expect(await check('0')).toBe(true);
    expect(await check('0.00')).toBe(true);
    expect(await check('1e3')).toBe(true);
    expect(await check('10.555')).toBe(true);
    expect(await check('-5.00')).toBe(true);
    expect(await check('1500.00')).toBe(false);
    expect(await check('0.50')).toBe(false);
  });

  it('US-07.8 a concurrent duplicate intent refused by the unique key answers conflict', async () => {
    prisma.clinical_service_obligations.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(
      service.createObligation(TENANT, ACTOR, SCOPE, dto()),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
