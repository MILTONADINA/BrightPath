import { Prisma } from '@prisma/client';
import { FinancePlanReferralsService } from '../finance-plan-referrals.service';
import { OTHER_SCHOOL, SCHOOL, STUDENT, TENANT } from './row-fixtures';

/**
 * In-memory stand-in for the Prisma surface FinancePlanReferralsService uses.
 * It enforces what the database enforces for these tables (a unique
 * (tenant, intent), one revocation per referral) and records every write by
 * model name, so a test can prove which tables a referral touches.
 */
export type Row = Record<string, unknown>;

export const PLAN = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
export const FOREIGN_PLAN = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
export const PAYER_REF = '0f9b1c44-2222-4444-8444-000000000002';
export const RECIPIENT = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
export const SOMEONE_ELSE = '12121212-1212-4212-8212-121212121212';
export const OTHER_TENANT = '34343434-3434-4434-8434-343434343434';
export const REFERRAL_INTENT = 'b1111111-1111-4111-8111-111111111111';
export const REVOKE_INTENT = 'b2222222-2222-4222-8222-222222222222';

const WRITES = ['create', 'update', 'updateMany', 'delete', 'deleteMany'];

function matches(row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, value]) =>
    value === undefined || key === 'revocations' ? true : row[key] === value,
  );
}

function uniqueViolation(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('unique', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

export function referralWorld() {
  const agreements: Row[] = [
    {
      id: PLAN,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: STUDENT,
      payer_ref: PAYER_REF,
      currency: 'USD',
      total_minor: 10000n,
      installments: [{ due_on: '2026-12-01', amount_minor: '10000' }],
    },
    {
      id: FOREIGN_PLAN,
      tenant_id: TENANT,
      organization_id: OTHER_SCHOOL,
      student_id: 'abababab-abab-4bab-8bab-abababababab',
      payer_ref: PAYER_REF,
      currency: 'USD',
      total_minor: 5000n,
      installments: [],
    },
  ];
  const events: Row[] = [
    { id: 'ev-1', agreement_id: PLAN, event: 'proposed' },
    { id: 'ev-2', agreement_id: PLAN, event: 'accepted' },
  ];
  const referrals: Row[] = [];
  const revocations: Row[] = [];
  const audits: Row[] = [];
  const writes: string[] = [];
  let sequence = 0;
  const clock = () => new Date(Date.UTC(2026, 10, 29, 9, 0, (sequence += 1)));

  const withRevocations = (row: Row, include: Row | undefined): Row =>
    include?.revocations
      ? {
          ...row,
          revocations: revocations
            .filter((r) => r.referral_id === row.id)
            .map((r) => ({ id: r.id, created_at: r.created_at })),
        }
      : { ...row };

  const api = () => ({
    finance_plan_agreements: {
      findFirst: ({ where }: { where?: Row }) =>
        Promise.resolve(agreements.find((row) => matches(row, where)) ?? null),
    },
    finance_plan_referrals: {
      findFirst: ({ where, include }: { where?: Row; include?: Row }) => {
        const none = (where?.revocations as Row | undefined)?.none;
        const row = referrals.find(
          (r) =>
            matches(r, where) &&
            (!none || !revocations.some((v) => v.referral_id === r.id)),
        );
        return Promise.resolve(row ? withRevocations(row, include) : null);
      },
      create: ({ data }: { data: Row }) => {
        writes.push('finance_plan_referrals');
        if (
          referrals.some(
            (r) =>
              r.tenant_id === data.tenant_id && r.intent_id === data.intent_id,
          )
        ) {
          return Promise.reject(uniqueViolation());
        }
        const row: Row = {
          id: `ref-${sequence + 1}`,
          created_at: clock(),
          ...data,
        };
        referrals.push(row);
        return Promise.resolve({ ...row });
      },
    },
    finance_plan_referral_revocations: {
      findFirst: ({ where }: { where?: Row }) =>
        Promise.resolve(revocations.find((row) => matches(row, where)) ?? null),
      create: ({ data }: { data: Row }) => {
        writes.push('finance_plan_referral_revocations');
        if (
          revocations.some(
            (r) =>
              r.referral_id === data.referral_id ||
              (r.tenant_id === data.tenant_id &&
                r.intent_id === data.intent_id),
          )
        ) {
          return Promise.reject(uniqueViolation());
        }
        const row: Row = {
          id: `rev-${sequence + 1}`,
          created_at: clock(),
          ...data,
        };
        revocations.push(row);
        return Promise.resolve({ ...row });
      },
    },
    audit_logs: {
      create: ({ data }: { data: Row }) => {
        writes.push('audit_logs');
        audits.push({ ...data });
        return Promise.resolve(data);
      },
    },
  });

  // Any model the service is not meant to touch fails loudly instead of
  // silently succeeding: a write to the plan, its events or anything that
  // gates a learner's school access is recorded and then refused.
  const guard = <T extends object>(target: T): T =>
    new Proxy(target, {
      get(inner, name) {
        if (name in inner) return Reflect.get(inner, name);
        return new Proxy(
          {},
          {
            get: (_model, method) => () => {
              if (WRITES.includes(String(method))) {
                writes.push(`${String(name)}.${String(method)}`);
              }
              throw new Error(
                `unexpected access ${String(name)}.${String(method)}`,
              );
            },
          },
        );
      },
    });
  const store = api();
  const tx = guard(store);
  const prisma = guard({
    ...store,
    $transaction: (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
  });

  return {
    agreements,
    events,
    referrals,
    revocations,
    audits,
    writes,
    service: new FinancePlanReferralsService(prisma as never),
  };
}
