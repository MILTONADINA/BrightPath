import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AdmissionsCapability } from '../common/capabilities/admissions.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { AdmissionsApplicationQueryService } from './admissions-application-query.service';
import { AdmissionsApplicationReadController } from './admissions-application-read.controller';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import { ADMISSIONS_REVIEWER_PACKET_FIELDS } from './admissions-reviewer-packet.helper';
import {
  AdmissionsCapabilityGrantSource,
  AdmissionsSchoolScope,
} from './admissions-school-scope.helper';

// FR-003 (BP-APPLICATION-REVIEW-AC-001): "reviewers see minimum permitted fields,
// preserve source versions". The packet is a closed allowlist built by the real
// service over an in-memory double; it carries no contact data, evidence content,
// free-text reason or person identity, even when the store returns extra columns.
// The prohibited-proxy catalogue is not named by the spec or BLUEPRINT: the packet
// infers nothing (open question, see the it.todo below).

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

const TENANT = '10000000-0000-0000-0000-0000000f0030';
const SCHOOL = '20000000-0000-0000-0000-0000000f0030';
const APP = '30000000-0000-0000-0000-0000000f0030';
const REVIEWER = '50000000-0000-0000-0000-0000000f0030';
const READER = '50000000-0000-0000-0000-0000000f0031';
const at = (minute: number) => new Date(Date.UTC(2026, 10, 10, 12, minute));
const scope = { tenant_id: TENANT, organization_id: SCHOOL };

const FORBIDDEN_KEYS = [
  'contact_name',
  'contact_value',
  'reason',
  'file_path',
  'storage_path',
  'content',
  'reviewer_id',
  'requested_by',
  'corrected_by',
  'respondent_principal_id',
  'date_of_birth',
  'nationality',
  'religion',
  'gender',
  'disability',
  'score',
  'verified',
  'verified_by',
  'accepted',
  'custody_path',
  'custody_file_ref',
];

function world(
  extra: Partial<Record<string, Row[]>> = {},
): Record<string, Row[]> {
  return {
    admission_applications: [
      {
        id: APP,
        ...scope,
        state: 'UNDER_REVIEW',
        version: 2,
        created_at: at(0),
        updated_at: at(5),
      },
    ],
    admission_reviews: [
      {
        id: 'rev-1',
        ...scope,
        application_id: APP,
        reviewer_id: REVIEWER,
        review_state: 'IN_REVIEW',
        conflict_declared: false,
        source_versions: {
          evidence_criteria_version: 2,
          correction_version: 1,
        },
        intent_id: 'i-rev',
        created_at: at(10),
      },
    ],
    admission_corrections: [
      {
        id: 'cor-1',
        ...scope,
        application_id: APP,
        correction_version: 1,
        base_version: 1,
        correction_kind: 'IDENTITY',
        reason: 'Parent phone +254700000000 corrected',
        corrected_by: REVIEWER,
        intent_id: 'i-cor',
        created_at: at(8),
      },
    ],
    admission_evidence_requests: [
      {
        id: 'req-1',
        ...scope,
        application_id: APP,
        policy_version_id: 'p',
        purpose: 'BIRTH_CERTIFICATE',
        deadline_policy_ref: 'DL-1',
        delivery_state: 'PENDING',
        intent_id: 'i-req',
        requested_by: REVIEWER,
        created_at: at(3),
        file_path: 'private/evidence/abc.pdf',
        content: 'base64...',
      },
    ],
    admission_evidence_items: [
      {
        id: 'item-1',
        ...scope,
        application_id: APP,
        evidence_request_id: 'req-1',
        purpose: 'BIRTH_CERTIFICATE',
        item_version: 1,
        receipt_state: 'RECEIVED',
        custody_path: 'private/evidence/abc.pdf',
        custody_file_ref: 'file-secret',
        received_by: REVIEWER,
        created_at: at(4),
      },
    ],
    admission_evidence_verifications: [
      {
        id: 'ver-1',
        ...scope,
        application_id: APP,
        evidence_item_id: 'item-1',
        verification_version: 1,
        verification_state: 'NOT_VERIFIED',
        verified_by: REVIEWER,
        created_at: at(6),
      },
    ],
    admission_offers: [],
    admission_capacity_reservations: [],
    admission_offer_responses: [],
    admission_decisions: [],
    admission_leads: [
      {
        id: 'lead-1',
        ...scope,
        contact_name: 'Amina',
        contact_value: 'amina@example.test',
      },
    ],
    admission_lead_followups: [],
    ...extra,
  };
}

function grants(only: AdmissionsCapability): AdmissionsCapabilityGrantSource {
  return {
    grantedScope: (_t, actor, capability) =>
      Promise.resolve(
        (actor === REVIEWER && capability === only) ||
          (actor === READER && capability === 'admissions.application_read')
          ? { tenantWide: false, organizationIds: [SCHOOL] }
          : null,
      ),
  };
}

function service(t: Record<string, Row[]>, ignoreSelect = false) {
  const double = readDouble(t);
  if (ignoreSelect) {
    // A store that ignores `select` and returns every column: the allowlist must hold.
    for (const model of Object.keys(t)) {
      (double.prisma as Record<string, unknown>)[model] = {
        findMany: (q: Query = {}) =>
          Promise.resolve(
            (t[model] ?? [])
              .filter((r) =>
                Object.entries(q.where ?? {}).every(([k, v]) =>
                  fieldMatches(r[k], v),
                ),
              )
              .map((r) => ({ ...r })),
          ),
        findFirst: (q: Query = {}) =>
          Promise.resolve(
            (t[model] ?? []).find((r) =>
              Object.entries(q.where ?? {}).every(([k, v]) =>
                fieldMatches(r[k], v),
              ),
            ) ?? null,
          ),
      };
    }
  }
  return new AdmissionsApplicationQueryService(
    double.prisma as unknown as PrismaService,
    new AdmissionsSchoolScope(grants('admissions.review')),
  );
}

function deepKeys(value: unknown, out: Set<string> = new Set()): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => deepKeys(v, out));
  else if (value && typeof value === 'object' && !(value instanceof Date)) {
    for (const [k, v] of Object.entries(value)) {
      out.add(k);
      if (k !== 'source_versions') deepKeys(v, out);
    }
  }
  return out;
}

describe('FR-003 reviewer packet: minimum permitted fields', () => {
  it('BP-APPLICATION-REVIEW-AC-001: returns exactly the allowlisted fields and preserves source versions', async () => {
    const packet = await service(world()).reviewPacket(
      TENANT,
      REVIEWER,
      APP,
      SCHOOL,
    );
    expect(Object.keys(packet).sort()).toEqual(
      [...ADMISSIONS_REVIEWER_PACKET_FIELDS.packet].sort(),
    );
    expect(Object.keys(packet.evidence_requests[0]).sort()).toEqual(
      [...ADMISSIONS_REVIEWER_PACKET_FIELDS.evidence_request].sort(),
    );
    expect(Object.keys(packet.corrections[0]).sort()).toEqual(
      [...ADMISSIONS_REVIEWER_PACKET_FIELDS.correction].sort(),
    );
    expect(packet.latest_review).toEqual({
      review_state: 'IN_REVIEW',
      source_versions: { evidence_criteria_version: 2, correction_version: 1 },
      created_at: at(10),
    });
    expect(packet.evidence_requests[0]).toMatchObject({
      purpose: 'BIRTH_CERTIFICATE',
      delivery_state: 'PENDING',
    });
    expect(Object.keys(packet.evidence_items[0]).sort()).toEqual(
      [...ADMISSIONS_REVIEWER_PACKET_FIELDS.evidence_item].sort(),
    );
    expect(packet.evidence_items[0]).toEqual({
      id: 'item-1',
      evidence_request_id: 'req-1',
      purpose: 'BIRTH_CERTIFICATE',
      item_version: 1,
      receipt_state: 'RECEIVED',
      verification_state: 'NOT_VERIFIED',
    });
    expect(packet.evidence_changed_since_review).toBe(false);
    for (const key of FORBIDDEN_KEYS)
      expect(deepKeys(packet).has(key)).toBe(false);
    expect(JSON.stringify(packet)).not.toMatch(
      /\+254700000000|amina|private\/evidence/i,
    );
  });

  it('stays closed when the store returns every column', async () => {
    const packet = await service(world(), true).reviewPacket(
      TENANT,
      REVIEWER,
      APP,
      SCHOOL,
    );
    expect(Object.keys(packet).sort()).toEqual(
      [...ADMISSIONS_REVIEWER_PACKET_FIELDS.packet].sort(),
    );
    for (const key of FORBIDDEN_KEYS)
      expect(deepKeys(packet).has(key)).toBe(false);
  });

  it('lists receipt without treating it as verification', async () => {
    const receivedOnly = world({ admission_evidence_verifications: [] });
    const packet = await service(receivedOnly).reviewPacket(
      TENANT,
      REVIEWER,
      APP,
      SCHOOL,
    );
    expect(packet.evidence_items[0]).toMatchObject({
      receipt_state: 'RECEIVED',
      verification_state: null,
    });
  });

  it('flags evidence changed since review for a newer correction version or a later evidence request', async () => {
    const newer = world({
      admission_corrections: [
        {
          id: 'cor-2',
          ...scope,
          application_id: APP,
          correction_version: 2,
          base_version: 2,
          correction_kind: 'IDENTITY',
          reason: 'x',
          created_at: at(9),
        },
      ],
    });
    expect(
      (await service(newer).reviewPacket(TENANT, REVIEWER, APP, SCHOOL))
        .evidence_changed_since_review,
    ).toBe(true);
    const later = world({
      admission_evidence_requests: [
        {
          id: 'req-2',
          ...scope,
          application_id: APP,
          purpose: 'PRIOR_REPORT',
          delivery_state: 'PENDING',
          created_at: at(20),
        },
      ],
    });
    expect(
      (await service(later).reviewPacket(TENANT, REVIEWER, APP, SCHOOL))
        .evidence_changed_since_review,
    ).toBe(true);
    const unreviewed = world({ admission_reviews: [] });
    const packet = await service(unreviewed).reviewPacket(
      TENANT,
      REVIEWER,
      APP,
      SCHOOL,
    );
    expect(packet.latest_review).toBeNull();
    expect(packet.evidence_changed_since_review).toBeNull();
  });

  it('requires the review capability: the read capability alone answers not found', async () => {
    await expect(
      service(world()).reviewPacket(TENANT, READER, APP, SCHOOL),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  });

  it('is release-gated: RELEASE.OPERATION.DISABLED under FIRST_SCHOOL_PORTAL_V1', () => {
    const guard = new AdmissionsReleaseGuard(new Reflector());
    const context = {
      getHandler: () =>
        AdmissionsApplicationReadController.prototype.reviewPacket,
      getClass: () => AdmissionsApplicationReadController,
    } as unknown as ExecutionContext;
    let code: unknown;
    try {
      guard.canActivate(context);
    } catch (error) {
      code = (error as { code?: unknown }).code;
    }
    expect(code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
  });

  // OPEN (unproven, tracked in workers/open-questions/backend-it-todo-2026-11-18.md): BP-APPLICATION-REVIEW-AC-001: OPEN QUESTION reviewers cannot infer eligibility from prohibited proxies (spec and BLUEPRINT name no prohibited-proxy catalogue; the packet adds no derived attribute and its allowlist stays closed until one is approved)
});
