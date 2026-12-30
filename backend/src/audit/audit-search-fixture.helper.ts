import type { PrismaService } from '../prisma/prisma.service';
import { AUDIT_SEARCH_SELECT } from './audit-search.service';

/**
 * In-memory audit_logs + audit_search_snapshots for the Feature 37 audit
 * specs. It evaluates exactly the where shapes the audit search builds
 * (AND, equality, `in`, created_at ranges) so the specs test the real
 * predicates, ordering and keyset continuation rather than mock call shapes.
 */
export interface AuditRow {
  id: string;
  tenant_id: string;
  school_id: string | null;
  user_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  status: string;
  created_at: Date;
  changes: Record<string, unknown>;
  ip_address: string | null;
}

type Where = Record<string, unknown>;

function matches(
  row: Record<string, unknown>,
  where: Where | undefined,
): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    if (key === 'AND') return (cond as Where[]).every((w) => matches(row, w));
    const value = row[key];
    if (cond !== null && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as { in?: unknown[]; gte?: Date; lte?: Date; lt?: Date };
      if (c.in && !c.in.includes(value)) return false;
      const t = value instanceof Date ? value.getTime() : NaN;
      if (c.gte && !(t >= c.gte.getTime())) return false;
      if (c.lte && !(t <= c.lte.getTime())) return false;
      if (c.lt && !(t < c.lt.getTime())) return false;
      return true;
    }
    return value === cond;
  });
}

const order = (a: AuditRow, b: AuditRow) =>
  b.created_at.getTime() - a.created_at.getTime() ||
  (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);

function project(row: AuditRow) {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(AUDIT_SEARCH_SELECT))
    out[key] = row[key as keyof AuditRow];
  return out;
}

export function inMemoryAuditPrisma(
  rows: AuditRow[],
  schools: readonly {
    id: string;
    tenant_id: string;
    organization_id: string;
  }[] = [],
) {
  const snapshots: Record<string, unknown>[] = [];
  const written: Record<string, unknown>[] = [];
  const prisma = {
    audit_logs: {
      count: ({ where }: { where?: Where }) =>
        Promise.resolve(rows.filter((r) => matches({ ...r }, where)).length),
      findMany: (args: {
        where?: Where;
        take: number;
        cursor?: { id: string };
        skip?: number;
      }) => {
        const sorted = rows
          .filter((r) => matches({ ...r }, args.where))
          .sort(order);
        const start = args.cursor
          ? sorted.findIndex((r) => r.id === args.cursor!.id)
          : 0;
        return Promise.resolve(
          start < 0
            ? []
            : sorted
                .slice(
                  start + (args.skip ?? 0),
                  start + (args.skip ?? 0) + args.take,
                )
                .map(project),
        );
      },
      create: ({ data }: { data: Record<string, unknown> }) => {
        written.push(data);
        return Promise.resolve(data);
      },
    },
    audit_search_snapshots: {
      // The compound unique plus any extra unique-where filter (tenant_id),
      // exactly as Prisma applies it: a row of another scope is invisible.
      findUnique: ({
        where: { principal_id_intent_id: key, ...rest },
      }: {
        where: {
          principal_id_intent_id: { principal_id: string; intent_id: string };
        } & Where;
      }) =>
        Promise.resolve(
          snapshots.find(
            (s) =>
              s.principal_id === key.principal_id &&
              s.intent_id === key.intent_id &&
              matches(s, rest),
          ) ?? null,
        ),
      findFirst: ({ where }: { where: Where }) =>
        Promise.resolve(snapshots.find((s) => matches(s, where)) ?? null),
      create: ({ data }: { data: Record<string, unknown> }) => {
        // @@unique([principal_id, intent_id]) (schema.prisma) is global.
        if (
          snapshots.some(
            (s) =>
              s.principal_id === data.principal_id &&
              s.intent_id === data.intent_id,
          )
        ) {
          return Promise.reject(
            Object.assign(new Error('Unique constraint failed'), {
              code: 'P2002',
            }),
          );
        }
        const row = { id: `snap-${snapshots.length + 1}`, ...data };
        snapshots.push(row);
        return Promise.resolve(row);
      },
    },
    schools: {
      findMany: ({
        where,
        take,
      }: {
        where: { tenant_id: string; organization_id: { in: string[] } };
        take: number;
      }) =>
        Promise.resolve(
          schools
            .filter(
              (school) =>
                school.tenant_id === where.tenant_id &&
                where.organization_id.in.includes(school.organization_id),
            )
            .slice(0, take)
            .map(({ id }) => ({ id })),
        ),
      findFirst: ({ where }: { where: { id: string; tenant_id: string } }) =>
        Promise.resolve({
          id: where.id,
          organization_id: `org-of-${where.id}`,
        }),
    },
  } as unknown as PrismaService;
  return { prisma, snapshots, written };
}

let seq = 0;
export function auditRow(partial: Partial<AuditRow>): AuditRow {
  seq += 1;
  return {
    id: `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
    tenant_id: 't-1',
    school_id: 'school-a',
    user_id: 'u-1',
    action: 'UPDATE',
    resource_type: 'students',
    resource_id: null,
    status: 'success',
    created_at: new Date(Date.UTC(2026, 9, 1, 0, 0, seq)),
    changes: { secret: 'PAYLOAD-SENSITIVE' },
    ip_address: '10.0.0.9',
    ...partial,
  };
}
