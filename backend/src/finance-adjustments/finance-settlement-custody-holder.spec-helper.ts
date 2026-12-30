import { Test } from '@nestjs/testing';
import { Prisma, type ledger_settlements } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LegacySettlementDelegationService } from '../finance/legacy-settlement-delegation.service';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import type { FinanceAdjustmentsRecordSettlementDto } from './dto/finance-adjustments-settlement.dto';
import { FinanceSettlementsService } from './finance-settlements.service';
import {
  financeAdmissionSnapshot,
  financeFenceFixture,
} from './finance-effect-fence.spec-helper';

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const ACTOR = '33333333-3333-4333-8333-333333333333';
export const HOLDER = '44444444-4444-4444-8444-444444444444';
export const LEARNER = '55555555-5555-4555-8555-555555555555';
export const PAYER = '66666666-6666-4666-8666-666666666666';
export const FOREIGN = '99999999-9999-4999-8999-999999999999';

export interface HolderRow {
  id: string;
  user_id: string;
  tenant_id: string;
  organization_id: string;
  deleted_at: Date | null;
  employment_status: string;
}

export function currentHolder(overrides: Partial<HolderRow> = {}): HolderRow {
  return {
    id: HOLDER,
    user_id: ACTOR,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    deleted_at: null,
    employment_status: 'active',
    ...overrides,
  };
}

export const principal: FinanceAdjustmentsPrincipal = {
  tenantId: TENANT,
  organizationId: SCHOOL,
  actorId: ACTOR,
  operationId: 'finance.settlement.record_manual',
  authoritySnapshot: financeAdmissionSnapshot({
    tenantId: TENANT,
    actorId: ACTOR,
  }),
};

export function settlementDto(
  overrides: Partial<FinanceAdjustmentsRecordSettlementDto> = {},
): FinanceAdjustmentsRecordSettlementDto {
  return {
    intent_id: '77777777-7777-4777-8777-777777777777',
    kind: 'cash',
    reference_namespace: 'cash_receipt',
    reference: 'RCPT-SEC-119',
    student_id: LEARNER,
    payer_ref: PAYER,
    captured_on: '2026-11-10',
    amount: '1500.00',
    currency: 'KES',
    custody_evidence_ref: 'cashbook-1',
    custody_holder_id: HOLDER,
    ...overrides,
  };
}

interface HolderQuery {
  where: {
    id?: string;
    user_id?: string;
    tenant_id?: string;
    organization_id?: string;
    deleted_at?: null;
    employment_status?: { in: string[] };
  };
  take?: number;
}

/** Predicate-sensitive Prisma double; never mock the custody check or money writers. */
export async function custodyHarness(rows: HolderRow[]) {
  const ledger: ledger_settlements[] = [];
  const collections: Prisma.collection_settlementsUncheckedCreateInput[] = [];
  const audits: Prisma.audit_logsUncheckedCreateInput[] = [];
  const events: string[] = [];
  const staffRead = jest.fn(({ where, take }: HolderQuery) => {
    events.push('staff');
    return Promise.resolve(
      rows
        .filter((row) => {
          const status = where.employment_status;
          return (
            (where.id === undefined || where.id === row.id) &&
            (where.user_id === undefined || where.user_id === row.user_id) &&
            (where.tenant_id === undefined ||
              where.tenant_id === row.tenant_id) &&
            (where.organization_id === undefined ||
              where.organization_id === row.organization_id) &&
            (where.deleted_at === undefined ||
              (where.deleted_at === null && row.deleted_at === null)) &&
            (status === undefined || status.in.includes(row.employment_status))
          );
        })
        .slice(0, take),
    );
  });
  const tx = {
    ...financeFenceFixture(principal),
    staff: { findMany: staffRead },
    students: { findFirst: jest.fn().mockResolvedValue({ id: LEARNER }) },
    student_guardians: {
      findFirst: jest.fn().mockResolvedValue({ id: PAYER }),
    },
    ledger_settlements: {
      create: jest.fn(
        ({ data }: { data: Prisma.ledger_settlementsUncheckedCreateInput }) => {
          events.push('ledger');
          const row: ledger_settlements = {
            id: '88888888-8888-4888-8888-888888888888',
            ...data,
            payer_ref: data.payer_ref ?? null,
            payer_text: data.payer_text ?? null,
            captured_on: new Date(data.captured_on),
            amount_minor: BigInt(data.amount_minor),
            proposed_obligation_id: data.proposed_obligation_id ?? null,
            created_at: new Date('2026-11-10T12:00:00.000Z'),
          };
          ledger.push(row);
          return Promise.resolve(row);
        },
      ),
    },
    collection_settlements: {
      create: jest.fn(
        ({
          data,
        }: {
          data: Prisma.collection_settlementsUncheckedCreateInput;
        }) => {
          events.push('collection');
          collections.push(data);
          return Promise.resolve(data);
        },
      ),
    },
    audit_logs: {
      create: jest.fn(
        ({ data }: { data: Prisma.audit_logsUncheckedCreateInput }) => {
          events.push('audit');
          audits.push(data);
          return Promise.resolve(data);
        },
      ),
    },
  };
  const outsideStaffRead = jest.fn(() => {
    throw new Error(
      'Custody membership must be resolved inside the effect transaction',
    );
  });
  const prisma = {
    ...financeFenceFixture(principal),
    staff: { findMany: outsideStaffRead },
    authority_generations: {
      findMany: jest.fn().mockResolvedValue([
        { subject_kind: 'tenant', subject_id: TENANT, generation: 1n },
        { subject_kind: 'principal', subject_id: ACTOR, generation: 1n },
      ]),
    },
    tenants: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ timezone: 'UTC', currency: 'KES' }),
    },
    student_guardians: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ guardian_id: PAYER, is_primary_contact: true }]),
    },
    ledger_settlements: {
      findFirst: jest.fn(() => Promise.resolve(ledger[0] ?? null)),
    },
    $transaction: jest.fn(
      async (callback: (client: typeof tx) => Promise<unknown>) => {
        events.push('transaction');
        try {
          return await callback(tx);
        } catch (error) {
          ledger.length = 0;
          collections.length = 0;
          audits.length = 0;
          throw error;
        }
      },
    ),
  };
  const moduleRef = await Test.createTestingModule({
    providers: [
      FinanceSettlementsService,
      LegacySettlementDelegationService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return {
    ledger,
    collections,
    audits,
    events,
    tx,
    prisma,
    outsideStaffRead,
    staffRead,
    service: moduleRef.get(FinanceSettlementsService),
    legacy: moduleRef.get(LegacySettlementDelegationService),
  };
}

export type CustodyHarness = Awaited<ReturnType<typeof custodyHarness>>;

export function assertNoSettlementEffects(h: CustodyHarness) {
  expect(h.tx.ledger_settlements.create).not.toHaveBeenCalled();
  expect(h.tx.collection_settlements.create).not.toHaveBeenCalled();
  expect(h.tx.audit_logs.create).not.toHaveBeenCalled();
  expect(h.ledger).toEqual([]);
  expect(h.collections).toEqual([]);
  expect(h.audits).toEqual([]);
  expect(h.outsideStaffRead).not.toHaveBeenCalled();
}
