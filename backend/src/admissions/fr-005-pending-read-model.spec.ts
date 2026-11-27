import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { AdmissionsApplicationQueryService } from './admissions-application-query.service';
import {
  AdmissionsApplicationSignals,
  deriveDisplayState,
} from './admissions-application-query-helper';
import {
  AdmissionsCapabilityGrantSource,
  AdmissionsSchoolScope,
} from './admissions-school-scope.helper';
import {
  ADMISSIONS_APPLICATION_STATES,
  ADMISSIONS_DISPLAY_STATES,
} from './dto/list-applications.query.dto';

// FR-005 (BP-ADMISSION-CAPACITY-RESERVE-AC-001): "an ambiguous multi-step state
// never appears as accepted admission". The real read service runs against an
// in-memory double; the display vocabulary has no admitted/enrolled value and every
// multi-step or inconsistent combination reads PENDING_NOT_ADMITTED.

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

const TENANT = '10000000-0000-0000-0000-0000000f0050';
const SCHOOL = '20000000-0000-0000-0000-0000000f0050';
const ACTOR = '50000000-0000-0000-0000-0000000f0050';
const app = (n: number) => `30000000-0000-0000-0000-00000000005${n}`;
const offer = (n: number) => `60000000-0000-0000-0000-00000000005${n}`;
const at = (minute: number) => new Date(Date.UTC(2026, 10, 10, 12, minute));
const scope = { tenant_id: TENANT, organization_id: SCHOOL };

function application(n: number, state: string): Row {
  return {
    id: app(n),
    ...scope,
    state,
    version: 3,
    created_at: at(n),
    updated_at: at(n + 10),
  };
}

function offerRow(n: number, a: number, version: number, state: string): Row {
  return {
    id: offer(n),
    ...scope,
    application_id: app(a),
    offer_version: version,
    offer_state: state,
    terms_version: `TERMS-${version}`,
    expires_at: at(50),
    local_deadline: new Date('2026-12-01'),
    superseded_at: state === 'SUPERSEDED' ? at(30) : null,
    expired_at: state === 'EXPIRED' ? at(40) : null,
    created_at: at(20 + version),
    decision_id: 'd',
    issued_by: ACTOR,
    intent_id: `o-${n}`,
  };
}

function reservation(n: number, a: number, o: number, state: string): Row {
  return {
    id: `70000000-0000-0000-0000-00000000005${n}`,
    ...scope,
    application_id: app(a),
    offer_id: offer(o),
    state,
    expires_at: at(55),
    released_at: state === 'RESERVED' ? null : at(45),
    created_at: at(25),
    slot_no: 1,
    reserved_by: ACTOR,
    intent_id: `r-${n}`,
  };
}

function tables(
  overrides: Partial<Record<string, Row[]>> = {},
): Record<string, Row[]> {
  return {
    admission_applications: [],
    admission_reviews: [],
    admission_corrections: [],
    admission_evidence_requests: [],
    admission_offers: [],
    admission_capacity_reservations: [],
    admission_offer_responses: [],
    admission_decisions: [],
    admission_leads: [],
    admission_lead_followups: [],
    ...overrides,
  };
}

const allSchools: AdmissionsCapabilityGrantSource = {
  grantedScope: () =>
    Promise.resolve({ tenantWide: false, organizationIds: [SCHOOL] }),
};

function service(t: Record<string, Row[]>) {
  const double = readDouble(t);
  const svc = new AdmissionsApplicationQueryService(
    double.prisma as unknown as PrismaService,
    new AdmissionsSchoolScope(allSchools),
  );
  return { svc, double };
}

describe('FR-005 pending read model: ambiguity never reads as admitted', () => {
  it('has no admitted or enrolled value in the display vocabulary', () => {
    for (const value of ADMISSIONS_DISPLAY_STATES) {
      // A value may say NOT_ADMITTED / NOT_ENROLLED, never claim either state.
      expect(value).not.toMatch(/(?<!NOT_)(ADMITTED|ENROLLED)/);
    }
    expect(ADMISSIONS_DISPLAY_STATES).toContain('PENDING_NOT_ADMITTED');
  });

  it('reads a reserved place with no confirmed response as PENDING_NOT_ADMITTED', async () => {
    const { svc } = service(
      tables({
        admission_applications: [application(1, 'OFFERED')],
        admission_offers: [offerRow(1, 1, 1, 'ISSUED')],
        admission_capacity_reservations: [reservation(1, 1, 1, 'RESERVED')],
      }),
    );
    const model = await svc.get(TENANT, ACTOR, app(1), SCHOOL);
    expect(model.display_state).toBe('PENDING_NOT_ADMITTED');
    expect(model.capacity_reservation).toMatchObject({
      state: 'RESERVED',
      offer_id: offer(1),
      released_at: null,
    });
    expect(model.offer_response).toBeNull();
  });

  it('reads an ACCEPTED application whose reservation was released as PENDING_NOT_ADMITTED', async () => {
    const { svc } = service(
      tables({
        admission_applications: [application(1, 'ACCEPTED')],
        admission_offers: [offerRow(1, 1, 1, 'ACCEPTED')],
        admission_capacity_reservations: [reservation(1, 1, 1, 'RELEASED')],
        admission_offer_responses: [
          {
            id: 'resp-1',
            ...scope,
            application_id: app(1),
            offer_id: offer(1),
            offer_version: 1,
            response: 'ACCEPTED',
            capacity_outcome: 'HELD_FOR_ACCEPTANCE',
            created_at: at(30),
          },
        ],
      }),
    );
    const model = await svc.get(TENANT, ACTOR, app(1), SCHOOL);
    expect(model.display_state).toBe('PENDING_NOT_ADMITTED');
    expect(model.capacity_reservation?.state).toBe('RELEASED');
  });

  it('reads a consistent acceptance as accepted-not-enrolled, never admitted', async () => {
    const { svc } = service(
      tables({
        admission_applications: [application(1, 'ACCEPTED')],
        admission_offers: [offerRow(1, 1, 1, 'ACCEPTED')],
        admission_capacity_reservations: [reservation(1, 1, 1, 'RESERVED')],
        admission_offer_responses: [
          {
            id: 'resp-1',
            ...scope,
            application_id: app(1),
            offer_id: offer(1),
            offer_version: 1,
            response: 'ACCEPTED',
            capacity_outcome: 'HELD_FOR_ACCEPTANCE',
            created_at: at(30),
          },
        ],
      }),
    );
    const model = await svc.get(TENANT, ACTOR, app(1), SCHOOL);
    expect(model.display_state).toBe('OFFER_ACCEPTED_NOT_ENROLLED');
    expect(model.offer_response).toMatchObject({
      response: 'ACCEPTED',
      offer_version: 1,
    });
    expect(model.offer_response).not.toHaveProperty('respondent_principal_id');
  });

  it('shows an expired offer and its EXPIRED reservation, not a live place', async () => {
    const { svc } = service(
      tables({
        admission_applications: [application(1, 'OFFERED')],
        admission_offers: [offerRow(1, 1, 1, 'EXPIRED')],
        admission_capacity_reservations: [reservation(1, 1, 1, 'EXPIRED')],
      }),
    );
    const model = await svc.get(TENANT, ACTOR, app(1), SCHOOL);
    expect(model.display_state).toBe('OFFER_EXPIRED');
    expect(model.capacity_reservation?.state).toBe('EXPIRED');
  });

  it('keeps supersession history newest first with the current offer on top', async () => {
    const { svc } = service(
      tables({
        admission_applications: [application(1, 'OFFERED')],
        admission_offers: [
          offerRow(1, 1, 1, 'SUPERSEDED'),
          offerRow(2, 1, 2, 'ISSUED'),
        ],
      }),
    );
    const model = await svc.get(TENANT, ACTOR, app(1), SCHOOL);
    expect(model.current_offer).toMatchObject({
      id: offer(2),
      offer_version: 2,
      offer_state: 'ISSUED',
    });
    expect(model.offer_history.map((o) => o.offer_version)).toEqual([2, 1]);
    expect(model.offer_history[1]).toMatchObject({
      offer_state: 'SUPERSEDED',
      terms_version: 'TERMS-1',
    });
    expect(model.display_state).toBe('PENDING_NOT_ADMITTED');
  });

  it('pages the queue by keyset (limit, nextCursor) and filters by state', async () => {
    const { svc } = service(
      tables({
        admission_applications: [
          application(1, 'SUBMITTED'),
          application(2, 'OFFERED'),
          application(3, 'SUBMITTED'),
        ],
      }),
    );
    const first = await svc.list(TENANT, ACTOR, {
      organization_id: SCHOOL,
      limit: 2,
    });
    expect(first.data.map((r) => r.id)).toEqual([app(1), app(2)]);
    expect(first.meta).toEqual({ limit: 2, hasMore: true, nextCursor: app(2) });
    const second = await svc.list(TENANT, ACTOR, {
      organization_id: SCHOOL,
      limit: 2,
      cursor: first.meta.nextCursor!,
    });
    expect(second.data.map((r) => r.id)).toEqual([app(3)]);
    expect(second.meta).toEqual({ limit: 2, hasMore: false, nextCursor: null });
    const submitted = await svc.list(TENANT, ACTOR, {
      organization_id: SCHOOL,
      state: 'SUBMITTED',
    });
    expect(submitted.data.map((r) => r.id)).toEqual([app(1), app(3)]);
    expect(submitted.data[0]).toMatchObject({
      display_state: 'NOT_DECIDED',
      evidence_changed_since_review: null,
    });
  });

  it('caps the page at 100 and answers 400 for a malformed or unknown cursor', async () => {
    const { svc } = service(
      tables({ admission_applications: [application(1, 'SUBMITTED')] }),
    );
    const page = await svc.list(TENANT, ACTOR, {
      organization_id: SCHOOL,
      limit: 500,
    });
    expect(page.meta.limit).toBe(100);
    for (const cursor of [
      'not-a-uuid',
      '30000000-0000-0000-0000-0000000000ff',
    ]) {
      await expect(
        svc.list(TENANT, ACTOR, { organization_id: SCHOOL, cursor }),
      ).rejects.toMatchObject({
        code: ErrorCode.VALIDATION_FIELD_INVALID,
      });
    }
  });

  it('never yields an accepted display for any state unless the acceptance is consistent', () => {
    const offers = [
      null,
      { id: 'o1', offer_state: 'ISSUED', offer_version: 1 },
      { id: 'o1', offer_state: 'ACCEPTED', offer_version: 1 },
      { id: 'o1', offer_state: 'EXPIRED', offer_version: 1 },
    ];
    const reservations = [
      null,
      ...['RESERVED', 'RELEASED', 'EXPIRED'].map((state) => ({
        id: 'r',
        offer_id: 'o1',
        state,
        expires_at: at(1),
        released_at: null,
      })),
    ];
    const responses = [
      null,
      ...['ACCEPTED', 'DECLINED', 'WITHDRAWN'].map((response) => ({
        id: 'p',
        offer_id: 'o1',
        offer_version: 1,
        response,
        capacity_outcome: 'NONE',
        created_at: at(2),
      })),
    ];
    for (const state of [...ADMISSIONS_APPLICATION_STATES, 'SOMETHING_NEW']) {
      for (const o of offers)
        for (const r of reservations)
          for (const p of responses) {
            const signals: AdmissionsApplicationSignals = {
              review: null,
              correction: null,
              evidence: null,
              offer: o,
              reservation: r,
              response: p,
            };
            const display = deriveDisplayState(state, signals);
            expect(ADMISSIONS_DISPLAY_STATES).toContain(display);
            if (display === 'OFFER_ACCEPTED_NOT_ENROLLED') {
              expect(state).toBe('ACCEPTED');
              expect(o?.offer_state).toBe('ACCEPTED');
              expect(r?.state).toBe('RESERVED');
              expect(p?.response).toBe('ACCEPTED');
            }
          }
    }
    expect(
      deriveDisplayState('SOMETHING_NEW', {
        review: null,
        correction: null,
        evidence: null,
        offer: null,
        reservation: null,
        response: null,
      }),
    ).toBe('PENDING_NOT_ADMITTED');
  });
});
