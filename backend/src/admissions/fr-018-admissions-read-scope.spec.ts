import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ADMISSIONS_CAPABILITIES } from '../common/capabilities/admissions.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { AdmissionsApplicationQueryService } from './admissions-application-query.service';
import { AdmissionsApplicationReadController } from './admissions-application-read.controller';
import { AdmissionsLeadHistoryController } from './admissions-lead-history.controller';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import {
  AdmissionsCapabilityGrantSource,
  AdmissionsSchoolScope,
  NoAdmissionsCapabilityGrants,
} from './admissions-school-scope.helper';

// FR-018 (INV-TENANCY-001, ADR-006) for the admissions read side: every query
// predicates tenant_id AND the school leaf organization_id (Prisma service_role
// bypasses RLS); capabilities are deny-by-default; a foreign tenant, foreign school,
// missing grant or unknown id all answer the same RESOURCE.NOT_FOUND; and every
// read route answers RELEASE.OPERATION.DISABLED under FIRST_SCHOOL_PORTAL_V1.

// ---- in-memory read double (honours where eq/in/gt, orderBy, distinct, cursor,
// skip, take, select) and logs every query's where clause for scope assertions.
type Row = Record<string, unknown>;
type Query = {
  where?: Row;
  orderBy?: Array<Record<string, 'asc' | 'desc'>>;
  distinct?: string[];
  take?: number;
  skip?: number;
  cursor?: { id: string };
  select?: Record<string, boolean>;
};

function fieldMatches(actual: unknown, expected: unknown): boolean {
  if (expected instanceof Date)
    return actual instanceof Date && actual.getTime() === expected.getTime();
  if (expected && typeof expected === 'object') {
    const op = expected as { in?: unknown[]; gt?: Date };
    if (op.in) return op.in.includes(actual);
    if (op.gt) return actual instanceof Date && actual > op.gt;
  }
  return actual === expected;
}

function readDouble(tables: Record<string, Row[]>) {
  const log: Array<{ model: string; where: Row }> = [];
  const run = (model: string, q: Query): Row[] => {
    log.push({ model, where: q.where ?? {} });
    let rows = (tables[model] ?? []).filter((row) =>
      Object.entries(q.where ?? {}).every(([k, v]) => fieldMatches(row[k], v)),
    );
    for (const order of [...(q.orderBy ?? [])].reverse()) {
      const [key, dir] = Object.entries(order)[0];
      const value = (r: Row) =>
        r[key] instanceof Date
          ? (r[key] as Date).getTime()
          : (r[key] as number | string);
      rows = [...rows].sort((a, b) => {
        const x = value(a) as number;
        const y = value(b) as number;
        return (x < y ? -1 : x > y ? 1 : 0) * (dir === 'asc' ? 1 : -1);
      });
    }
    if (q.distinct) {
      const seen = new Set<string>();
      rows = rows.filter((r) => {
        const key = q.distinct!.map((k) => String(r[k])).join('|');
        return seen.has(key) ? false : (seen.add(key), true);
      });
    }
    if (q.cursor)
      rows = rows.slice(
        Math.max(
          rows.findIndex((r) => r.id === q.cursor!.id),
          0,
        ),
      );
    rows = rows.slice(
      q.skip ?? 0,
      q.take === undefined ? undefined : (q.skip ?? 0) + q.take,
    );
    if (!q.select) return rows.map((r) => ({ ...r }));
    return rows.map((r) =>
      Object.fromEntries(Object.keys(q.select!).map((k) => [k, r[k]])),
    );
  };
  const prisma: Record<string, unknown> = {};
  for (const model of Object.keys(tables)) {
    prisma[model] = {
      findMany: (q: Query = {}) => Promise.resolve(run(model, q)),
      findFirst: (q: Query = {}) =>
        Promise.resolve(run(model, { ...q, take: 1 })[0] ?? null),
    };
  }
  return { prisma, log };
}
// ---- end double

const TENANT = '10000000-0000-0000-0000-0000000f0180';
const OTHER_TENANT = '10000000-0000-0000-0000-0000000f0181';
const SCHOOL = '20000000-0000-0000-0000-0000000f0180';
const OTHER_SCHOOL = '20000000-0000-0000-0000-0000000f0181';
const ACTOR = '50000000-0000-0000-0000-0000000f0180';
const APP = '30000000-0000-0000-0000-0000000f0180';
const FOREIGN_APP = '30000000-0000-0000-0000-0000000f0181';
const LEAD = '80000000-0000-0000-0000-0000000f0180';
const EXPIRED_LEAD = '80000000-0000-0000-0000-0000000f0181';
const at = (minute: number) => new Date(Date.UTC(2026, 10, 10, 12, minute));
const future = new Date(Date.now() + 86_400_000);
const past = new Date(Date.now() - 86_400_000);

function world(): Record<string, Row[]> {
  const mine = { tenant_id: TENANT, organization_id: SCHOOL };
  return {
    admission_applications: [
      {
        id: APP,
        ...mine,
        state: 'SUBMITTED',
        version: 1,
        created_at: at(1),
        updated_at: at(1),
      },
      {
        id: FOREIGN_APP,
        tenant_id: TENANT,
        organization_id: OTHER_SCHOOL,
        state: 'SUBMITTED',
        version: 1,
        created_at: at(2),
        updated_at: at(2),
      },
      {
        id: '30000000-0000-0000-0000-0000000f0182',
        tenant_id: OTHER_TENANT,
        organization_id: SCHOOL,
        state: 'SUBMITTED',
        version: 1,
        created_at: at(3),
        updated_at: at(3),
      },
    ],
    admission_reviews: [],
    admission_corrections: [],
    admission_evidence_requests: [],
    admission_evidence_items: [],
    admission_evidence_verifications: [],
    admission_offers: [],
    admission_capacity_reservations: [],
    admission_offer_responses: [],
    admission_decisions: [],
    admission_leads: [
      { id: LEAD, ...mine, retention_expires_at: future },
      { id: EXPIRED_LEAD, ...mine, retention_expires_at: past },
    ],
    admission_lead_followups: [
      {
        id: '90000000-0000-0000-0000-000000000001',
        ...mine,
        lead_id: LEAD,
        purpose: 'ADMISSIONS_ENQUIRY',
        channel: 'PHONE',
        disposition: 'NO_ANSWER',
        assigned_owner_id: ACTOR,
        recorded_by: ACTOR,
        intent_id: 'f1',
        created_at: at(1),
      },
      {
        id: '90000000-0000-0000-0000-000000000002',
        ...mine,
        lead_id: LEAD,
        purpose: 'ADMISSIONS_ENQUIRY',
        channel: 'PHONE',
        disposition: 'PROVIDER_TIMEOUT',
        assigned_owner_id: ACTOR,
        recorded_by: ACTOR,
        intent_id: 'f2',
        created_at: at(2),
      },
      {
        id: '90000000-0000-0000-0000-000000000003',
        ...mine,
        lead_id: LEAD,
        purpose: 'ADMISSIONS_ENQUIRY',
        channel: 'PHONE',
        disposition: 'CONTACTED',
        assigned_owner_id: ACTOR,
        recorded_by: ACTOR,
        intent_id: 'f3',
        created_at: at(3),
      },
      {
        id: '90000000-0000-0000-0000-000000000004',
        tenant_id: TENANT,
        organization_id: OTHER_SCHOOL,
        lead_id: LEAD,
        purpose: 'X',
        channel: 'PHONE',
        disposition: 'OPT_OUT',
        assigned_owner_id: ACTOR,
        recorded_by: ACTOR,
        intent_id: 'f4',
        created_at: at(4),
      },
    ],
  };
}

const grantedIn = (school: string): AdmissionsCapabilityGrantSource => ({
  grantedScope: (tenantId) =>
    Promise.resolve(
      tenantId === TENANT
        ? { tenantWide: false, organizationIds: [school] }
        : null,
    ),
});

function harness(grants: AdmissionsCapabilityGrantSource = grantedIn(SCHOOL)) {
  const double = readDouble(world());
  const svc = new AdmissionsApplicationQueryService(
    double.prisma as unknown as PrismaService,
    new AdmissionsSchoolScope(grants),
  );
  return { svc, log: double.log };
}

/** The four read entry points, all selecting SCHOOL. */
function reads(
  svc: AdmissionsApplicationQueryService,
  tenant = TENANT,
  school = SCHOOL,
  app = APP,
) {
  return [
    () => svc.list(tenant, ACTOR, { organization_id: school }),
    () => svc.get(tenant, ACTOR, app, school),
    () => svc.reviewPacket(tenant, ACTOR, app, school),
    () => svc.leadFollowUps(tenant, ACTOR, LEAD, { organization_id: school }),
  ];
}

describe('FR-018 admissions read scope (INV-TENANCY-001, ADR-006)', () => {
  it('declares a distinct read capability, deny-by-default', async () => {
    expect(ADMISSIONS_CAPABILITIES).toContain('admissions.application_read');
    const { svc, log } = harness(new NoAdmissionsCapabilityGrants());
    for (const read of reads(svc)) {
      await expect(read()).rejects.toMatchObject({
        code: ErrorCode.RESOURCE_NOT_FOUND,
      });
    }
    // Denied before any domain read.
    expect(log).toHaveLength(0);
  });

  it('predicates tenant_id AND organization_id on every query it issues', async () => {
    const { svc, log } = harness();
    for (const read of reads(svc)) await read();
    expect(log.length).toBeGreaterThan(10);
    for (const entry of log) {
      expect(entry.where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
    }
  });

  it('lists only the selected school of the caller tenant', async () => {
    const { svc } = harness();
    const page = await svc.list(TENANT, ACTOR, { organization_id: SCHOOL });
    expect(page.data.map((r) => r.id)).toEqual([APP]);
  });

  it('answers the same not found for a foreign-school id, a foreign tenant and a selector outside the grant', async () => {
    const { svc } = harness();
    await expect(
      svc.get(TENANT, ACTOR, FOREIGN_APP, SCHOOL),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    await expect(
      svc.reviewPacket(TENANT, ACTOR, FOREIGN_APP, SCHOOL),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    for (const read of reads(svc, OTHER_TENANT)) {
      await expect(read()).rejects.toMatchObject({
        code: ErrorCode.RESOURCE_NOT_FOUND,
      });
    }
    for (const read of reads(svc, TENANT, OTHER_SCHOOL, FOREIGN_APP)) {
      await expect(read()).rejects.toMatchObject({
        code: ErrorCode.RESOURCE_NOT_FOUND,
      });
    }
  });

  it('lead follow-up history: truthful failure state, school-scoped opt-out, expired lead not found', async () => {
    const { svc } = harness();
    const page = await svc.leadFollowUps(TENANT, ACTOR, LEAD, {
      organization_id: SCHOOL,
      limit: 2,
    });
    expect(page.data.map((r) => [r.disposition, r.delivery_failed])).toEqual([
      ['NO_ANSWER', true],
      ['PROVIDER_TIMEOUT', true],
    ]);
    expect(page.meta.hasMore).toBe(true);
    // The OPT_OUT row belongs to another school and must not leak into this one.
    expect(page.opted_out).toBe(false);
    const rest = await svc.leadFollowUps(TENANT, ACTOR, LEAD, {
      organization_id: SCHOOL,
      cursor: page.meta.nextCursor!,
    });
    expect(rest.data.map((r) => [r.disposition, r.delivery_failed])).toEqual([
      ['CONTACTED', false],
    ]);
    for (const row of rest.data) {
      expect(row).not.toHaveProperty('contact_value');
      expect(row).not.toHaveProperty('contact_name');
    }
    await expect(
      svc.leadFollowUps(TENANT, ACTOR, EXPIRED_LEAD, {
        organization_id: SCHOOL,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    await expect(
      svc.leadFollowUps(TENANT, ACTOR, LEAD, {
        organization_id: SCHOOL,
        cursor: 'bad',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });
  });

  it('every read route answers RELEASE.OPERATION.DISABLED under FIRST_SCHOOL_PORTAL_V1', () => {
    const guard = new AdmissionsReleaseGuard(new Reflector());
    const handlers: Array<[unknown, unknown]> = [
      [
        AdmissionsApplicationReadController,
        AdmissionsApplicationReadController.prototype.list,
      ],
      [
        AdmissionsApplicationReadController,
        AdmissionsApplicationReadController.prototype.get,
      ],
      [
        AdmissionsApplicationReadController,
        AdmissionsApplicationReadController.prototype.reviewPacket,
      ],
      [
        AdmissionsLeadHistoryController,
        AdmissionsLeadHistoryController.prototype.history,
      ],
    ];
    for (const [cls, handler] of handlers) {
      const context = {
        getHandler: () => handler,
        getClass: () => cls,
      } as unknown as ExecutionContext;
      let code: unknown;
      try {
        guard.canActivate(context);
      } catch (error) {
        code = (error as { code?: unknown }).code;
      }
      expect(code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    }
  });
});
