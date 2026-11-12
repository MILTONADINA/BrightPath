import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ClinicalBillingController } from './clinical-billing.controller';
import { ClinicalBillingService } from './clinical-billing.service';
import {
  UnconfiguredBillingPayers,
  type BillingCatalogPort,
  type BillingPayerPort,
} from './clinical-billing.ports';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import type { PrismaService } from '../prisma/prisma.service';
import { CreateClinicalObligationDto } from './dto/clinical-billing.dto';

/**
 * FR-008 (BP-HEALTH-BILLING-001) behaviour spec. A clinical encounter never charges
 * a payer by itself; an obligation needs an authorized finance actor, an approved
 * item for the exact currency, current payer authority and minimum financial fields.
 * Billing state never proves clinical outcome. The routes are release-gated (FR-009).
 */

const asPrisma = (value: object) => value as PrismaService;

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const ACTOR = 'user-finance-1';
const LEARNER = 'stu-a';
const ENCOUNTER = 'visit-1';
const INTENT = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

const dto = (over: Partial<CreateClinicalObligationDto> = {}) =>
  Object.assign(new CreateClinicalObligationDto(), {
    learner_id: LEARNER,
    encounter_id: ENCOUNTER,
    intent_id: INTENT,
    service_item_ref: 'svc-screening-basic',
    currency_code: 'XOF',
    amount: '1500.00',
    payer_ref: 'payer-district-3',
    ...over,
  });

describe('FR-008 clinical billing: no silent charge, minimum financial fields', () => {
  let prisma: {
    students: { findFirst: jest.Mock };
    clinic_visits: { findFirst: jest.Mock };
    clinical_service_obligations: { findFirst: jest.Mock; create: jest.Mock };
  };
  let catalog: { isApprovedItem: jest.Mock };
  let payers: { payerHasAuthority: jest.Mock };
  let service: ClinicalBillingService;

  beforeEach(() => {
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
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => ({
          id: 'obl-1',
          obligation_state: 'open',
          amount: { toString: () => String(data.amount) },
          ...data,
        })),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    catalog = { isApprovedItem: jest.fn().mockResolvedValue(true) };
    payers = { payerHasAuthority: jest.fn().mockResolvedValue(true) };
    service = new ClinicalBillingService(
      asPrisma(prisma),
      catalog as BillingCatalogPort,
      payers as BillingPayerPort,
    );
  });

  it('FR-008 only admin and finance roles may create an obligation; a clinical role cannot', () => {
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      ClinicalBillingController.prototype.create,
    ) as string[];
    expect(roles.sort()).toEqual([UserRole.ADMIN, UserRole.FINANCE].sort());
    expect(roles).not.toContain(UserRole.NURSE);
  });

  it('FR-008 the approved item is checked for the exact currency, not the item alone', async () => {
    catalog.isApprovedItem.mockImplementation(
      async ({ currencyCode }: { currencyCode: string }) =>
        currencyCode === 'XOF',
    );
    await expect(
      service.createObligation(
        TENANT,
        ACTOR,
        SCOPE,
        dto({ currency_code: 'EUR' }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(catalog.isApprovedItem).toHaveBeenCalledWith(
      expect.objectContaining({
        serviceItemRef: 'svc-screening-basic',
        currencyCode: 'EUR',
      }),
    );
    expect(prisma.clinical_service_obligations.create).not.toHaveBeenCalled();
  });

  it('FR-008 an encounter that is not in scope cannot be billed, so no payer is charged', async () => {
    prisma.clinic_visits.findFirst.mockResolvedValue({
      id: ENCOUNTER,
      organization_id: 'school-b',
    });
    await expect(
      service.createObligation(TENANT, ACTOR, SCOPE, dto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(payers.payerHasAuthority).not.toHaveBeenCalled();
    expect(prisma.clinical_service_obligations.create).not.toHaveBeenCalled();
  });

  it('FR-008 unconfigured payer authority refuses even with an approved item', async () => {
    const closed = new ClinicalBillingService(
      asPrisma(prisma),
      catalog as BillingCatalogPort,
      new UnconfiguredBillingPayers(),
    );
    await expect(
      closed.createObligation(TENANT, ACTOR, SCOPE, dto()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.clinical_service_obligations.create).not.toHaveBeenCalled();
  });

  it('FR-008 billing state never proves clinical outcome: the result has no outcome field', async () => {
    const result = await service.createObligation(TENANT, ACTOR, SCOPE, dto());
    expect(Object.keys(result).sort()).toEqual(
      [
        'amount',
        'currency_code',
        'dispatch_state',
        'id',
        'obligation_state',
        'payer_ref',
        'replayed',
        'service_item_ref',
      ].sort(),
    );
    expect(result.obligation_state).toBe('open');
  });

  it('FR-008 the database admits only financial obligation states, never a clinical outcome', () => {
    const sql = readFileSync(
      join(
        __dirname,
        '../../../supabase/migrations/20261110124041_clinical_service_obligations.sql',
      ),
      'utf8',
    );
    expect(sql).toMatch(/obligation_state IN \('open', 'cancelled'\)/);
    // The state CHECK is the only state column; no outcome or delivery column exists.
    const code = sql.replace(/--.*$/gm, '');
    expect(code).not.toMatch(/\b(outcome|delivery_state|treatment_state)\b/i);
  });

  it('FR-008 no clinical encounter, health or sync path writes or reads a financial obligation', () => {
    const scanned: string[] = [];
    const walk = (dir: string): void => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (path.endsWith('.ts') && !path.endsWith('.spec.ts')) {
          scanned.push(path);
        }
      }
    };
    const src = join(__dirname, '..');
    for (const area of [
      'clinic-visits',
      'clinical-encounters',
      'health',
      'sync',
    ]) {
      walk(join(src, area));
    }
    expect(scanned.length).toBeGreaterThan(0);
    const offenders = scanned.filter((path) => {
      const text = readFileSync(path, 'utf8');
      return /clinical_service_obligations|ClinicalBillingService/.test(text);
    });
    expect(offenders).toEqual([]);
  });
});
