import type { PrismaService } from '../../prisma/prisma.service';
import type { UxJourneysCapabilityGrantPort } from '../ux-journeys-capability-grants.port';
import type { SupportHandoffRow } from '../support-handoffs-view.helper';
import { SupportHandoffsService } from '../support-handoffs.service';

export const TENANT_A = '11111111-1111-4111-8111-111111111111';
export const TENANT_B = '22222222-2222-4222-8222-222222222222';
export const ORG_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const ORG_A2 = 'abababab-abab-4bab-8bab-abababababab';
export const STAFF = '33333333-3333-4333-8333-333333333333';
export const INTENT = '44444444-4444-4444-8444-444444444444';
export const HANDOFF = '55555555-5555-4555-8555-555555555555';

/** In-memory stand-in for the Prisma surface the handoff service uses. */
export function handoffPrisma(seed: SupportHandoffRow[] = []) {
  const rows: SupportHandoffRow[] = [...seed];
  const events: Array<Record<string, unknown>> = [];
  const audits: Array<Record<string, unknown>> = [];
  const field = (row: SupportHandoffRow, k: string): unknown =>
    Object.getOwnPropertyDescriptor(row, k)?.value;
  const matches = (row: SupportHandoffRow, where: Record<string, unknown>) =>
    Object.entries(where).every(([k, v]) => {
      if (v && typeof v === 'object' && 'in' in v) {
        return (v as { in: unknown[] }).in.includes(
          (row as unknown as Record<string, unknown>)[k],
        );
      }
      if (v && typeof v === 'object' && 'gt' in v) {
        return String(field(row, k)) > String(v.gt);
      }
      return (row as unknown as Record<string, unknown>)[k] === v;
    });
  const tables = {
    organizations: {
      findFirst: jest.fn(
        ({ where }: { where: { id: string; tenant_id: string } }) =>
          Promise.resolve(
            [ORG_A, ORG_A2].includes(where.id) && where.tenant_id === TENANT_A
              ? { id: where.id }
              : null,
          ),
      ),
    },
    support_handoffs: {
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(rows.find((r) => matches(r, where)) ?? null),
      ),
      findMany: jest.fn(
        ({ where, take }: { where: Record<string, unknown>; take: number }) =>
          Promise.resolve(
            rows
              .filter((r) => matches(r, where))
              .sort((a, b) => (a.id < b.id ? -1 : 1))
              .slice(0, take),
          ),
      ),
      create: jest.fn(({ data }: { data: Omit<SupportHandoffRow, 'id'> }) => {
        const row: SupportHandoffRow = {
          ...data,
          id: HANDOFF,
          opened_at: new Date(),
          reconciled_at: null,
        };
        rows.push(row);
        return Promise.resolve(row);
      }),
      updateMany: jest.fn(
        ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const hit = rows.filter((r) => matches(r, where));
          hit.forEach((r) => {
            r.state = data.state as string;
            r.version += 1;
            r.reconciled_at = data.reconciled_at as Date;
          });
          return Promise.resolve({ count: hit.length });
        },
      ),
    },
    support_handoff_events: {
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        events.push(data);
        return Promise.resolve(data);
      }),
    },
    audit_logs: {
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        audits.push(data);
        return Promise.resolve(data);
      }),
    },
  };
  const prisma = {
    ...tables,
    $transaction: jest.fn(
      (fn: (tx: typeof tables) => Promise<unknown>): Promise<unknown> =>
        fn(tables),
    ),
  };
  return { prisma, rows, events, audits };
}

export function grantsFor(
  organizationId: string | null,
): UxJourneysCapabilityGrantPort {
  return {
    grantedOrganizationId: jest.fn(() => Promise.resolve(organizationId)),
  };
}

export function handoffService(
  organizationId: string | null,
  seed: SupportHandoffRow[] = [],
) {
  const fake = handoffPrisma(seed);
  const service = new SupportHandoffsService(
    fake.prisma as unknown as PrismaService,
    grantsFor(organizationId),
  );
  return { service, ...fake };
}

export const CREATE_BODY = {
  intent_id: INTENT,
  organization_id: ORG_A,
  subject_kind: 'payment_query' as const,
  subject_ref: 'learner-ref-81',
  minimum_data_ref: 'paper-form-2026-11-10-04',
};
