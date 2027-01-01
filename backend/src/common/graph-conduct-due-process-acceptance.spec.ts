import { HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { selectHonouringPrisma } from './testing/prisma-select.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import { CreateConductAllegationDto } from '../disciplinary/dto/conduct-allegation.dto';
import { ConductIntakeService } from '../disciplinary/conduct/conduct-intake.service';
import { ConductProtectiveMeasureService } from '../disciplinary/conduct/conduct-protective-measure.service';
import { ConductInvestigationService } from '../disciplinary/conduct/conduct-investigation.service';
import { ConductMeasureReviewService } from '../disciplinary/conduct/conduct-measure-review.service';
import { ConductCaseFactService } from '../disciplinary/conduct/conduct-case-fact.service';
import { CreateCaseFactDto } from '../disciplinary/dto/conduct-case-fact.dto';
import { UpdateIncidentDto } from '../disciplinary/dto/disciplinary.dto';
import { ValidationPipe } from '@nestjs/common';
import { ConductEvidenceCustodyService } from '../disciplinary/conduct/conduct-evidence-custody.service';
import { ConductEvidenceChainService } from '../disciplinary/conduct/conduct-evidence-chain.service';
import { ConductEvidenceDisclosureService } from '../disciplinary/conduct/conduct-evidence-disclosure.service';
import { ConductWitnessStatementService } from '../disciplinary/conduct/conduct-witness-statement.service';
import { ConductCaseListService } from '../disciplinary/conduct/conduct-case-list.service';
import { ConductHearingReceiptService } from '../disciplinary/conduct/conduct-hearing-receipt.service';
import { ConductAllegationDecisionService } from '../disciplinary/conduct/conduct-allegation-decision.service';
import { ConductPolicyVersionService } from '../disciplinary/conduct/conduct-policy-version.service';
import { DisciplinaryHearingsService } from '../disciplinary/disciplinary-hearings.service';
import { ConductOutcomeObligationService } from '../disciplinary/conduct/conduct-outcome-obligation.service';
import { ConductAppealService } from '../disciplinary/conduct/conduct-appeal.service';
import { ConductAppealDecisionService } from '../disciplinary/conduct/conduct-appeal-decision.service';
import { ConductRestorationService } from '../disciplinary/conduct/conduct-restoration.service';
import { CreateSanctionDto } from '../disciplinary/dto/disciplinary.dto';
import { ConductOfflineDraftService } from '../disciplinary/conduct/conduct-offline-draft.service';

/**
 * BPB-CONDUCT-DUE-PROCESS D5 acceptance (features/feature-60-conduct-due-process.md,
 * graph task PRODUCT-D5-BPB-CONDUCT-DUE-PROCESS). Each case runs one whole
 * Gherkin scenario across the real conduct services. The in-memory Prisma
 * below applies `where` (operators, OR/AND/NOT and the relation filters the
 * services use), `select`, `orderBy`, paging and the `(tenant_id, intent_id)`
 * unique keys to rows, so the services' own tenant, school, capability,
 * conflict and policy predicates decide every outcome.
 */
const TENANT_A = '10000000-0000-4000-8000-0000000c6001';
const TENANT_B = '10000000-0000-4000-8000-0000000c6002';
const S1 = '20000000-0000-4000-8000-0000000c6001';
const S2 = '20000000-0000-4000-8000-0000000c6002';
const LEARNER = '50000000-0000-4000-8000-0000000c6001';
const LEARNER_S2 = '50000000-0000-4000-8000-0000000c6002';
const REPORTER = '30000000-0000-4000-8000-0000000c6001';
const MASTER = '30000000-0000-4000-8000-0000000c6002';
const SAFETY = '30000000-0000-4000-8000-0000000c6003';
const INVESTIGATOR = '30000000-0000-4000-8000-0000000c6004';
const PANEL = '30000000-0000-4000-8000-0000000c6005';
const REVIEWER = '30000000-0000-4000-8000-0000000c6006';
const EXECUTOR = '30000000-0000-4000-8000-0000000c6007';
const ADMIN_S2 = '30000000-0000-4000-8000-0000000c6008';
const GUARDIAN = '30000000-0000-4000-8000-0000000c6009';
const NARRATIVE = 'SENTINEL-NARRATIVE learner pushed a peer at break';
const NOW = new Date('2026-11-10T08:00:00.000Z');

const uuid = (n: number) =>
  `90000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

/** Relations the conduct services filter or select through. */
type Relation = {
  table: string;
  kind: 'one' | 'many';
  local: string;
  foreign: string;
};
const RELATIONS: Record<string, Record<string, Relation>> = {
  conduct_purpose_grants: {
    withdrawals: {
      table: 'conduct_purpose_withdrawals',
      kind: 'many',
      local: 'id',
      foreign: 'grant_id',
    },
  },
  conduct_protective_measures: {
    conduct_measure_reviews: {
      table: 'conduct_measure_reviews',
      kind: 'many',
      local: 'id',
      foreign: 'measure_id',
    },
  },
  behavior_incidents: {
    students: {
      table: 'students',
      kind: 'one',
      local: 'student_id',
      foreign: 'id',
    },
    conduct_allegations: {
      table: 'conduct_allegations',
      kind: 'many',
      local: 'id',
      foreign: 'behavior_incident_id',
    },
  },
  conduct_hearing_receipts: {
    disciplinary_hearings: {
      table: 'disciplinary_hearings',
      kind: 'one',
      local: 'hearing_id',
      foreign: 'id',
    },
  },
  counseling_sessions: {
    students: {
      table: 'students',
      kind: 'one',
      local: 'student_id',
      foreign: 'id',
    },
  },
  disciplinary_sanctions: {
    students: {
      table: 'students',
      kind: 'one',
      local: 'student_id',
      foreign: 'id',
    },
    behavior_incidents: {
      table: 'behavior_incidents',
      kind: 'one',
      local: 'incident_id',
      foreign: 'id',
    },
  },
  disciplinary_hearings: {
    behavior_incidents: {
      table: 'behavior_incidents',
      kind: 'one',
      local: 'incident_id',
      foreign: 'id',
    },
  },
};

/** `@default(now())` columns per table (schema.prisma). */
const NOW_DEFAULTS: Record<string, string[]> = {
  conduct_appeal_decisions: ['decided_at'],
  conduct_restorations: ['recorded_at'],
  conduct_conflict_checks: ['checked_at'],
};

const comparable = (v: unknown) => (v instanceof Date ? v.getTime() : v);

class ConductDb {
  readonly tables: Record<string, Row[]> = {};
  private seq = 0;

  rows(table: string): Row[] {
    this.tables[table] ??= [];
    return this.tables[table];
  }

  seed(table: string, row: Row): Row {
    this.seq += 1;
    const full = { id: uuid(this.seq), created_at: NOW, ...row };
    this.rows(table).push(full);
    return full;
  }

  matches(table: string, row: Row, where: Where = {}): boolean {
    return Object.entries(where).every(([key, cond]) => {
      if (cond === undefined) return true;
      if (key === 'OR')
        return (cond as Where[]).some((w) => this.matches(table, row, w));
      if (key === 'AND')
        return (cond as Where[]).every((w) => this.matches(table, row, w));
      if (key === 'NOT')
        return !(Array.isArray(cond) ? cond : [cond]).some((w) =>
          this.matches(table, row, w as Where),
        );
      const relation = RELATIONS[table]?.[key];
      if (relation) return this.matchRelation(relation, row, cond as Where);
      return this.matchValue(row[key], cond);
    });
  }

  private related(relation: Relation, row: Row): Row[] {
    return this.rows(relation.table).filter(
      (c) => c[relation.foreign] === row[relation.local],
    );
  }

  private matchRelation(relation: Relation, row: Row, cond: Where): boolean {
    const children = this.related(relation, row);
    if (relation.kind === 'one') {
      const inner = ('is' in cond ? cond.is : cond) as Where | null;
      if (inner === null) return children.length === 0;
      return children.some((c) => this.matches(relation.table, c, inner));
    }
    const hit = (w: unknown) =>
      children.filter((c) => this.matches(relation.table, c, w as Where));
    if ('some' in cond && hit(cond.some).length === 0) return false;
    if ('none' in cond && hit(cond.none).length > 0) return false;
    if ('every' in cond && hit(cond.every).length !== children.length)
      return false;
    return true;
  }

  /** Attach the relations a `select` names (to-one row, or filtered to-many list). */
  withRelations(
    table: string,
    row: Row,
    select?: Record<string, unknown>,
  ): Row {
    const out = { ...row };
    for (const [key, wanted] of Object.entries(select ?? {})) {
      const relation = RELATIONS[table]?.[key];
      if (!relation || !wanted) continue;
      if (relation.kind === 'one') {
        out[key] = this.related(relation, row)[0] ?? null;
        continue;
      }
      const nested = wanted as {
        where?: Where;
        orderBy?: unknown;
        take?: number;
      };
      out[key] = this.found(relation.table, {
        where: {
          ...(nested.where ?? {}),
          [relation.foreign]: row[relation.local],
        },
        orderBy: nested.orderBy,
        take: nested.take,
      });
    }
    return out;
  }

  private matchValue(value: unknown, cond: unknown): boolean {
    if (cond === null) return value === null || value === undefined;
    if (cond instanceof Date) return comparable(value) === cond.getTime();
    if (typeof cond !== 'object' || Array.isArray(cond)) return value === cond;
    const c = cond as Record<string, unknown>;
    if ('equals' in c && !this.matchValue(value, c.equals)) return false;
    if ('not' in c && this.matchValue(value, c.not)) return false;
    if ('in' in c && !(c.in as unknown[]).includes(value)) return false;
    if ('notIn' in c && (c.notIn as unknown[]).includes(value)) return false;
    if ('has' in c && !((value as unknown[]) ?? []).includes(c.has))
      return false;
    const known = [
      'equals',
      'not',
      'in',
      'notIn',
      'has',
      'lt',
      'lte',
      'gt',
      'gte',
    ];
    if (!Object.keys(c).some((k) => known.includes(k))) {
      // A nested object filter (JSON path is not used by these services).
      return false;
    }
    if (value === null || value === undefined) {
      return !['lt', 'lte', 'gt', 'gte'].some((k) => k in c);
    }
    const v = comparable(value) as number;
    const bound = (key: string) => comparable(c[key]) as number;
    if ('lt' in c && !(v < bound('lt'))) return false;
    if ('lte' in c && !(v <= bound('lte'))) return false;
    if ('gt' in c && !(v > bound('gt'))) return false;
    if ('gte' in c && !(v >= bound('gte'))) return false;
    return true;
  }

  found(
    table: string,
    args: {
      where?: Where;
      orderBy?: unknown;
      take?: number;
      skip?: number;
    } = {},
  ): Row[] {
    const specs = (
      Array.isArray(args.orderBy)
        ? args.orderBy
        : args.orderBy
          ? [args.orderBy]
          : []
    ) as Record<string, 'asc' | 'desc'>[];
    const hits = this.rows(table)
      .filter((r) => this.matches(table, r, args.where))
      .sort((a, b) => {
        for (const spec of specs) {
          const [field, dir] = Object.entries(spec)[0];
          const av = comparable(a[field]) as number;
          const bv = comparable(b[field]) as number;
          if (av === bv) continue;
          return (av < bv ? -1 : 1) * (dir === 'desc' ? -1 : 1);
        }
        return 0;
      });
    const from = args.skip ?? 0;
    return hits.slice(from, from + (args.take ?? hits.length));
  }

  insert(table: string, data: Row): Row {
    const intent = data.intent_id;
    if (
      typeof intent === 'string' &&
      this.rows(table).some(
        (r) => r.tenant_id === data.tenant_id && r.intent_id === intent,
      )
    ) {
      throw new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      });
    }
    this.seq += 1;
    const defaults = Object.fromEntries(
      (NOW_DEFAULTS[table] ?? []).map((column) => [column, new Date()]),
    );
    const row: Row = {
      id: uuid(this.seq),
      created_at: NOW,
      ...defaults,
      ...data,
    };
    this.rows(table).push(row);
    return { ...row };
  }

  private delegate(table: string) {
    type Args = {
      where?: Where;
      orderBy?: unknown;
      take?: number;
      skip?: number;
      select?: Record<string, unknown>;
    };
    const first = (args?: Args) => {
      const [row] = this.found(table, { ...args, take: 1 });
      return row ? this.withRelations(table, row, args?.select) : null;
    };
    return {
      findFirst: async (args?: Args) => first(args),
      findUnique: async (args?: Args) => first(args),
      findMany: async (args?: Args) =>
        this.found(table, args).map((r) =>
          this.withRelations(table, r, args?.select),
        ),
      count: async (args?: { where?: Where }) =>
        this.found(table, { where: args?.where }).length,
      create: async (args: { data: Row }) => this.insert(table, args.data),
      createMany: async (args: { data: Row[] }) => {
        args.data.forEach((d) => this.insert(table, d));
        return { count: args.data.length };
      },
      updateMany: async (args: { where: Where; data: Row }) => {
        const hits = this.found(table, { where: args.where });
        const live = this.rows(table).filter((r) =>
          hits.some((h) => h.id === r.id),
        );
        live.forEach((r) => Object.assign(r, args.data));
        return { count: live.length };
      },
      update: async (args: { where: Where; data: Row }) => {
        const row = this.rows(table).find((r) =>
          this.matches(table, r, args.where),
        );
        if (!row) {
          throw new Prisma.PrismaClientKnownRequestError('missing', {
            code: 'P2025',
            clientVersion: 'test',
          });
        }
        Object.assign(row, args.data);
        return { ...row };
      },
      deleteMany: async (args: { where: Where }) => {
        const keep = this.rows(table).filter(
          (r) => !this.matches(table, r, args.where),
        );
        const count = this.rows(table).length - keep.length;
        this.tables[table] = keep;
        return { count };
      },
      groupBy: async (args: { by: string[]; where?: Where }) => {
        const groups = new Map<string, Row>();
        for (const row of this.found(table, { where: args.where })) {
          const key = JSON.stringify(args.by.map((k) => row[k]));
          const group = groups.get(key) ?? {
            ...Object.fromEntries(args.by.map((k) => [k, row[k]])),
            _count: { _all: 0 },
          };
          (group._count as { _all: number })._all += 1;
          groups.set(key, group);
        }
        return [...groups.values()];
      },
    };
  }

  /** The Prisma-shaped client (delegates honour `select`) to give a service. */
  client(): PrismaService {
    const base: Record<string, unknown> = {
      // appendAuditFact takes the per-tenant advisory lock inside each unit.
      $executeRaw: async () => 0,
      $transaction: async (arg: unknown) =>
        typeof arg === 'function'
          ? (arg as (tx: unknown) => Promise<unknown>)(this.client())
          : Promise.all(arg as Promise<unknown>[]),
    };
    const proxy = new Proxy(base, {
      get: (target, prop) =>
        typeof prop === 'string' && !(prop in target)
          ? this.delegate(prop)
          : Reflect.get(target, prop),
    });
    return selectHonouringPrisma(proxy) as unknown as PrismaService;
  }

  audits(action: string): Row[] {
    return this.rows('audit_logs').filter((r) => r.action === action);
  }
}

/** Two schools in tenant A, a learner in each, the staff and grants per role. */
function world() {
  const db = new ConductDb();
  const role = (user: string, roleName: string, org: string | null = S1) =>
    db.seed('user_roles', {
      user_id: user,
      tenant_id: TENANT_A,
      role: roleName,
      organization_id: org,
    });
  role(REPORTER, 'teacher');
  role(MASTER, 'discipline_master');
  role(SAFETY, 'deputy_principal');
  role(PANEL, 'principal');
  role(REVIEWER, 'principal');
  role(EXECUTOR, 'discipline_master');
  role(ADMIN_S2, 'admin', S2);
  role(GUARDIAN, 'parent');
  for (const [id, org] of [
    [LEARNER, S1],
    [LEARNER_S2, S2],
  ]) {
    db.seed('students', {
      id,
      tenant_id: TENANT_A,
      organization_id: org,
      deleted_at: null,
    });
  }
  for (const person of [INVESTIGATOR, PANEL, REVIEWER, EXECUTOR, MASTER]) {
    db.seed('profiles', {
      id: person,
      tenant_id: TENANT_A,
      organization_id: S1,
      status: 'active',
    });
  }
  return db;
}

const intakeDto = (over: Partial<CreateConductAllegationDto> = {}) =>
  Object.assign(new CreateConductAllegationDto(), {
    intent_id: uuid(7001),
    student_id: LEARNER,
    incident_type: 'fighting',
    severity: 'major',
    narrative: NARRATIVE,
    occurred_at: '2026-11-09T13:15:00+03:00',
    reported_at: '2026-11-09T15:00:00Z',
    school_time_zone: 'Africa/Nairobi',
    vocabulary_version: 'vocab-2026.1',
    policy_version: 'conduct-policy-7',
    reporter_contact_permitted: true,
    immediate_danger: false,
    ...over,
  });

/** The HTTP status and coded body a refusal carries. */
async function refusal(
  call: Promise<unknown>,
): Promise<{ status: number; code?: string }> {
  try {
    await call;
  } catch (error) {
    if (error instanceof HttpException) {
      const body = error.getResponse() as { code?: string };
      return { status: error.getStatus(), code: body?.code };
    }
    const domain = error as { code?: string; getStatus?: () => number };
    return { status: domain.getStatus?.() ?? -1, code: domain.code };
  }
  throw new Error('expected a refusal');
}

/** A recorded allegation on LEARNER (the reporter is the S1 teacher). */
async function recordIntake(
  db: ConductDb,
  over: Partial<CreateConductAllegationDto> = {},
) {
  const result = await new ConductIntakeService(db.client()).recordAllegation(
    TENANT_A,
    REPORTER,
    intakeDto(over),
  );
  const incident = db.rows('behavior_incidents')[0];
  return { result, incidentId: incident?.id as string };
}

/** A clear latest conflict-register row for `person` in `role` on a case. */
function clearConflict(
  db: ConductDb,
  incidentId: string,
  person: string,
  role: string,
  declared = false,
  checkedAt = new Date('2026-11-09T00:00:00Z'),
) {
  return db.seed('conduct_conflict_checks', {
    tenant_id: TENANT_A,
    organization_id: S1,
    behavior_incident_id: incidentId,
    person_user_id: person,
    role,
    conflict_declared: declared,
    checked_at: checkedAt,
  });
}

/** A conduct policy in force at S1 with every decision value configured. */
function seedPolicy(db: ConductDb, over: Row = {}) {
  return db.seed('conduct_policy_versions', {
    tenant_id: TENANT_A,
    organization_id: S1,
    jurisdiction: 'KE',
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_until: null,
    appeal_window_days: 30,
    proof_standard: 'balance_of_probabilities',
    aggregate_min_cell_size: 3,
    allowed_outcome_types: ['warning', 'detention'],
    ...over,
  });
}

function grantCapability(
  db: ConductDb,
  user: string,
  capability: string,
  org = S1,
) {
  return db.seed('conduct_safety_assignments', {
    tenant_id: TENANT_A,
    organization_id: org,
    user_id: user,
    capability,
    revoked_at: null,
  });
}

const measureDto = (over: Row = {}) => ({
  intent_id: uuid(7101),
  action: 'monitoring' as const,
  reason_code: 'safety_interim',
  review_by: '2026-11-12T08:00:00.000Z',
  expires_at: '2026-11-14T08:00:00.000Z',
  ...over,
});

const factDto = (fact_kind: string, intent: number, reason = 'recorded') =>
  Object.assign(new CreateCaseFactDto(), {
    intent_id: uuid(intent),
    fact_kind,
    reason_code: reason,
  });

const validation = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

const sha = (c: string) => c.repeat(64);

function grantPurpose(
  db: ConductDb,
  principal: string,
  partition: string,
  over: Row = {},
) {
  return db.seed('conduct_purpose_grants', {
    tenant_id: TENANT_A,
    organization_id: S1,
    principal_id: principal,
    partition,
    expires_at: null,
    ...over,
  });
}

const HEARING_DATE = new Date('2026-11-12T00:00:00Z');

/** A recorded allegation, a policy in force and a scheduled (not final) hearing. */
async function hearingCase(db: ConductDb) {
  const { incidentId, result } = await recordIntake(db);
  seedPolicy(db);
  const hearing = db.seed('disciplinary_hearings', {
    tenant_id: TENANT_A,
    incident_id: incidentId,
    hearing_date: HEARING_DATE,
    is_final: false,
    decision: null,
    witness_statements: null,
  });
  return {
    incidentId,
    allegationId: result.allegation_id,
    hearingId: hearing.id as string,
  };
}

let receiptSeq = 8100;
function receipt(
  db: ConductDb,
  hearingId: string,
  receipt_kind: string,
  over: Row = {},
) {
  return new ConductHearingReceiptService(db.client()).recordReceipt(
    TENANT_A,
    MASTER,
    hearingId,
    {
      intent_id: uuid((receiptSeq += 1)),
      receipt_kind,
      ...over,
    } as never,
  );
}

/** Accessible notice before the hearing, learner and advocate present. */
async function fairReceipts(db: ConductDb, hearingId: string) {
  await receipt(db, hearingId, 'notice_delivered', {
    accessible: true,
    delivered_on: '2026-11-10',
  });
  await receipt(db, hearingId, 'participant_present', {
    party_role: 'learner',
  });
  await receipt(db, hearingId, 'participant_present', {
    party_role: 'advocate',
  });
}

let decisionSeq = 8300;
function decide(
  db: ConductDb,
  actor: string,
  hearingId: string,
  allegationId: string,
  over: Row = {},
) {
  return new ConductAllegationDecisionService(
    db.client(),
    new ConductPolicyVersionService(db.client()),
  ).record(
    TENANT_A,
    actor,
    hearingId,
    {
      intent_id: uuid((decisionSeq += 1)),
      allegation_id: allegationId,
      decision: 'substantiated',
      reasons: 'Two consistent witness accounts and CCTV.',
      proof_standard_met: true,
      ...over,
    } as never,
    NOW,
  );
}

function finalize(
  db: ConductDb,
  hearingId: string,
  decision = 'substantiated',
) {
  return new DisciplinaryHearingsService(db.client()).recordHearingOutcome(
    hearingId,
    { tenantId: TENANT_A, actorId: PANEL },
    { decision, notes: 'Reasoned per allegation.' },
  );
}

/** A whole fair process: receipts, impartial decision maker, final finding. */
async function fairFinding(db: ConductDb) {
  const c = await hearingCase(db);
  await fairReceipts(db, c.hearingId);
  clearConflict(db, c.incidentId, PANEL, 'decision_maker');
  await decide(db, PANEL, c.hearingId, c.allegationId);
  await finalize(db, c.hearingId);
  return c;
}

const EXEC_ACTOR = { tenantId: TENANT_A, actorId: EXECUTOR };

/** The executor (a separate person from approver and decision maker) imposes. */
function imposeSanction(
  db: ConductDb,
  c: { incidentId: string; hearingId: string },
  over: Row = {},
  approverId = MASTER,
) {
  return new DisciplinaryHearingsService(db.client()).createSanction(
    EXEC_ACTOR,
    {
      incident_id: c.incidentId,
      student_id: LEARNER,
      hearing_id: c.hearingId,
      sanction_type: 'detention',
      start_date: '2026-11-16',
      duration_days: 2,
      conditions: 'Supervised study hall',
      ...over,
    } as never,
    { approvalReference: 'APR-60-1', approverId },
  );
}

function completeSanction(db: ConductDb, id: string, actorId = EXECUTOR) {
  return new DisciplinaryHearingsService(db.client()).completeSanction(id, {
    tenantId: TENANT_A,
    actorId,
  });
}

let appealSeq = 8500;
function fileAppeal(db: ConductDb, hearingId: string, over: Row = {}) {
  return new ConductAppealService(
    db.client(),
    new ConductPolicyVersionService(db.client()),
  ).file(
    TENANT_A,
    MASTER,
    hearingId,
    {
      intent_id: uuid((appealSeq += 1)),
      channel_available: true,
      ...over,
    } as never,
    new Date(Date.now() + 60_000),
  );
}

function decideAppeal(
  db: ConductDb,
  reviewer: string,
  appealId: string,
  outcome: 'upheld' | 'overturned' = 'overturned',
) {
  return new ConductAppealDecisionService(db.client()).decide(
    TENANT_A,
    reviewer,
    appealId,
    {
      intent_id: uuid((appealSeq += 1)),
      outcome,
      reasons: 'New CCTV angle shows no contact.',
    } as never,
  );
}

describe('graph conduct-due-process acceptance', () => {
  it('BP-BLUEPRINT-0734-AC-001: Intake leaves the learner status at allegation', async () => {
    // Given an authorized reporter and a learner named in the report
    const db = world();
    // When a report alleging misconduct is recorded
    const { result, incidentId } = await recordIntake(db);

    // Then the learner-facing status is "allegation"
    expect(result).toEqual({
      allegation_id: expect.any(String),
      learner_status: 'allegation',
      triage_status: 'screened',
      manual_response_required: false,
      replayed: false,
    });
    const [allegation] = db.rows('conduct_allegations');
    expect(allegation.learner_status).toBe('allegation');
    expect(db.rows('behavior_incidents')[0].status).toBe('allegation');

    // And no guilt, sanction or broad disclosure is implied by intake
    for (const forbidden of ['finding', 'sanction', 'guilt', 'decision']) {
      expect(allegation).not.toHaveProperty(forbidden);
    }
    for (const table of [
      'conduct_allegation_decisions',
      'conduct_case_facts',
      'disciplinary_actions',
      'conduct_outcome_obligations',
      'notifications',
      'conduct_disclosures',
    ]) {
      expect(db.rows(table)).toHaveLength(0);
    }
    expect(JSON.stringify(result)).not.toContain('SENTINEL-NARRATIVE');
    const [audit] = db.audits('conduct.allegation.recorded');
    expect(audit).toMatchObject({ resource_id: allegation.id, school_id: S1 });
    expect(JSON.stringify(audit)).not.toContain('SENTINEL-NARRATIVE');
    // A learner of the other school is not reachable through this reporter.
    expect(
      (
        await refusal(
          new ConductIntakeService(db.client()).recordAllegation(
            TENANT_A,
            REPORTER,
            intakeDto({ intent_id: uuid(7002), student_id: LEARNER_S2 }),
          ),
        )
      ).status,
    ).toBe(404);
    expect(incidentId).toBeDefined();
  });

  it('BP-BLUEPRINT-0737-AC-001: Unsupported criminal or external labels are denied', async () => {
    // Given a reporter with permitted contact and narrative, and no current
    // referral authority (intake never holds one)
    const db = world();
    const intake = new ConductIntakeService(db.client());

    // When the allegation is labelled criminal / external actors are to be notified
    for (const [n, label] of [
      [7201, 'criminal'],
      [7202, 'police'],
      [7203, 'external_outcome'],
    ] as const) {
      // Then the unsupported label and external-outcome claim are denied
      expect(
        await refusal(
          intake.recordAllegation(
            TENANT_A,
            REPORTER,
            intakeDto({ intent_id: uuid(n), label }),
          ),
        ),
      ).toEqual({ status: 422, code: 'LABEL_DENIED' });
    }
    // ... before any write, and no external referral or notice exists.
    for (const table of [
      'behavior_incidents',
      'conduct_allegations',
      'notifications',
      'audit_logs',
    ]) {
      expect(db.rows(table)).toHaveLength(0);
    }

    // And what was actually reported is retained with its provenance.
    const kept = await intake.recordAllegation(
      TENANT_A,
      REPORTER,
      intakeDto({ intent_id: uuid(7204), reporter_contact_permitted: false }),
    );
    const [row] = db.rows('conduct_allegations');
    expect(row).toMatchObject({
      id: kept.allegation_id,
      narrative: NARRATIVE,
      reporter_user_id: REPORTER,
      reporter_contact_permitted: false,
      school_time_zone: 'Africa/Nairobi',
      vocabulary_version: 'vocab-2026.1',
      policy_version: 'conduct-policy-7',
      triage_status: 'screened',
      learner_status: 'allegation',
      created_by: REPORTER,
      organization_id: S1,
    });
    expect((row.occurred_at_instant as Date).toISOString()).toBe(
      '2026-11-09T10:15:00.000Z',
    );
    expect((row.reported_at_instant as Date).toISOString()).toBe(
      '2026-11-09T15:00:00.000Z',
    );
    // The local incident day is computed in the school's zone.
    expect(
      (db.rows('behavior_incidents')[0].incident_date as Date).toISOString(),
    ).toBe('2026-11-09T00:00:00.000Z');
    expect(db.audits('conduct.allegation.recorded')).toHaveLength(1);
    // External referral requires its own current authority: no label carries it.
    expect(row).not.toHaveProperty('label');
    expect(db.rows('notifications')).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0742-AC-001: Replayed reports yield one intake and triage precedes investigation', async () => {
    const db = world();
    const intake = new ConductIntakeService(db.client());
    const investigation = new ConductInvestigationService(db.client());
    grantCapability(db, SAFETY, 'conduct_safety_authority');

    // Given a report submitted with an intent identity, in immediate danger
    const first = await intake.recordAllegation(
      TENANT_A,
      REPORTER,
      intakeDto({ immediate_danger: true }),
    );
    // When the report is replayed
    const replay = await intake.recordAllegation(
      TENANT_A,
      REPORTER,
      intakeDto({ immediate_danger: true }),
    );
    // Then one intake and minimum safety triage exist
    expect(replay).toEqual({ ...first, replayed: true });
    expect(db.rows('conduct_allegations')).toHaveLength(1);
    expect(db.rows('behavior_incidents')).toHaveLength(1);
    expect(first).toMatchObject({
      triage_status: 'emergency_escalation',
      manual_response_required: true,
    });
    const incidentId = db.rows('behavior_incidents')[0].id as string;
    // Exculpatory evidence is on the case before any action.
    const exculpatory = db.seed('conduct_evidence_items', {
      tenant_id: TENANT_A,
      organization_id: S1,
      behavior_incident_id: incidentId,
      label: 'exculpatory_cctv',
    });

    // And the least restrictive approved time-bounded protective action is used
    const measures = new ConductProtectiveMeasureService(db.client());
    expect(
      await refusal(
        measures.record(
          TENANT_A,
          SAFETY,
          incidentId,
          measureDto({ intent_id: uuid(7301), action: 'suspension' }) as never,
          NOW,
        ),
      ),
    ).toEqual({ status: 422, code: 'PROTECTIVE_MEASURE_INVALID' });
    const measure = await measures.record(
      TENANT_A,
      SAFETY,
      incidentId,
      measureDto() as never,
      NOW,
    );
    expect(measure).toMatchObject({
      action: 'monitoring',
      status: 'active',
      expires_at: '2026-11-14T08:00:00.000Z',
    });

    // And an investigator with an undeclared conflict is rushed onto the case
    seedPolicy(db);
    const assign = (n: number) =>
      investigation.assign(
        TENANT_A,
        MASTER,
        incidentId,
        { intent_id: uuid(n), investigator_user_id: INVESTIGATOR },
        NOW,
      );
    expect(await refusal(assign(7401))).toEqual({
      status: 422,
      code: 'CONFLICT_UNDECLARED',
    });
    clearConflict(db, incidentId, INVESTIGATOR, 'investigator', true);
    expect(await refusal(assign(7402))).toEqual({
      status: 422,
      code: 'CONFLICT_DECLARED',
    });
    expect(db.rows('conduct_investigations')).toHaveLength(0);

    // Then the investigator needs a current conflict-checked assignment and
    // policy version
    clearConflict(
      db,
      incidentId,
      INVESTIGATOR,
      'investigator',
      false,
      new Date('2026-11-09T12:00:00Z'),
    );
    const assigned = await assign(7403);
    const [row] = db.rows('conduct_investigations');
    expect(row).toMatchObject({
      id: assigned.id,
      investigator_user_id: INVESTIGATOR,
      policy_version_id: db.rows('conduct_policy_versions')[0].id,
      assigned_by: MASTER,
    });

    // And emergency action cannot erase exculpatory material or the allegation status
    expect(db.rows('conduct_allegations')[0].learner_status).toBe('allegation');
    expect(db.rows('behavior_incidents')[0].status).toBe('allegation');
    expect(db.rows('conduct_evidence_items')).toEqual([exculpatory]);
  });

  it('BP-BLUEPRINT-0735-AC-001: An emergency measure expires or escalates and is never a sanction', async () => {
    // Given a current safety authority and triage that requires protection
    const db = world();
    const { incidentId } = await recordIntake(db, { immediate_danger: true });
    grantCapability(db, SAFETY, 'conduct_safety_authority');
    grantCapability(db, REVIEWER, 'conduct_safety_authority');
    const measures = new ConductProtectiveMeasureService(db.client());
    // A teacher without the safety capability cannot create one.
    expect(
      (
        await refusal(
          measures.record(
            TENANT_A,
            REPORTER,
            incidentId,
            measureDto() as never,
            NOW,
          ),
        )
      ).status,
    ).toBe(403);

    // When an emergency protective measure is created
    const created = await measures.record(
      TENANT_A,
      SAFETY,
      incidentId,
      measureDto() as never,
      NOW,
    );
    // Then it has an expiry and a review-by time
    expect(created).toMatchObject({
      status: 'active',
      review_by: '2026-11-12T08:00:00.000Z',
      expires_at: '2026-11-14T08:00:00.000Z',
      safety_authority_id: SAFETY,
    });
    // ... and a window without a review-by before the expiry is refused.
    expect(
      await refusal(
        measures.record(
          TENANT_A,
          SAFETY,
          incidentId,
          measureDto({
            intent_id: uuid(7102),
            review_by: '2026-11-20T08:00:00.000Z',
          }) as never,
          NOW,
        ),
      ),
    ).toEqual({ status: 422, code: 'PROTECTIVE_MEASURE_INVALID' });

    // ... and escalates for independent review when overdue
    expect(await measures.escalations(TENANT_A, SAFETY, NOW)).toEqual([]);
    const overdue = await measures.escalations(
      TENANT_A,
      SAFETY,
      new Date('2026-11-13T08:00:00Z'),
    );
    expect(overdue).toEqual([
      expect.objectContaining({ id: created.id, status: 'review_overdue' }),
    ]);
    const expired = await measures.escalations(
      TENANT_A,
      SAFETY,
      new Date('2026-11-15T08:00:00Z'),
    );
    expect(expired).toEqual([
      expect.objectContaining({ id: created.id, status: 'expired' }),
    ]);
    // The review is independent: the authority that set it cannot review it.
    const reviews = new ConductMeasureReviewService(db.client());
    const reviewDto = (n: number) =>
      ({
        intent_id: uuid(n),
        decision: 'end',
        reason_code: 'risk_resolved',
      }) as never;
    expect(
      (
        await refusal(
          reviews.review(
            TENANT_A,
            SAFETY,
            created.id,
            reviewDto(7501),
            new Date('2026-11-13T08:00:00Z'),
          ),
        )
      ).status,
    ).toBe(403);
    clearConflict(db, incidentId, REVIEWER, 'protective_reviewer');
    const reviewed = await reviews.review(
      TENANT_A,
      REVIEWER,
      created.id,
      reviewDto(7502),
      new Date('2026-11-13T08:00:00Z'),
    );
    expect(reviewed).toMatchObject({ decision: 'end', reviewer_id: REVIEWER });
    expect(
      await measures.escalations(
        TENANT_A,
        SAFETY,
        new Date('2026-11-15T08:00:00Z'),
      ),
    ).toEqual([]);

    // And it cannot appear as a finding or sanction
    const facts = new ConductCaseFactService(db.client());
    for (const kind of ['finding', 'sanction'] as const) {
      expect(
        await facts.listFacts(TENANT_A, MASTER, incidentId, kind, 100),
      ).toEqual([]);
    }
    expect(db.rows('conduct_allegation_decisions')).toHaveLength(0);
    expect(db.rows('disciplinary_actions')).toHaveLength(0);
    expect(db.rows('behavior_incidents')[0].status).toBe('allegation');
    expect(db.rows('conduct_protective_measures')[0]).not.toHaveProperty(
      'sanction_type',
    );
  });

  it('BP-BLUEPRINT-0736-AC-001: Distinct versioned records replace one mutable status', async () => {
    // Given a case with a protective measure, investigation, allegation,
    // evidence disclosure, finding, sanction, appeal, correction and restoration
    const db = world();
    const { incidentId } = await recordIntake(db);
    const facts = new ConductCaseFactService(db.client());
    const kinds = [
      'protective_measure',
      'investigation',
      'allegation',
      'evidence_disclosure',
      'finding',
      'sanction',
      'appeal',
      'correction',
      'restoration',
    ] as const;
    let n = 7600;
    for (const kind of kinds) {
      await facts.recordFact(
        TENANT_A,
        MASTER,
        incidentId,
        factDto(kind, (n += 1)),
      );
    }
    // A corrected finding is a second version, not an overwrite.
    const corrected = await facts.recordFact(
      TENANT_A,
      MASTER,
      incidentId,
      factDto('finding', (n += 1), 'corrected_on_appeal'),
    );

    // When a contract proposes one mutable case status
    // Then contract review rejects the collapsed authority
    await expect(
      validation.transform(
        { status: 'sanctioned' },
        { type: 'body', metatype: UpdateIncidentDto },
      ),
    ).rejects.toBeDefined();
    await expect(
      validation.transform(
        {
          intent_id: uuid(7690),
          fact_kind: 'case_status',
          reason_code: 'closed',
        },
        { type: 'body', metatype: CreateCaseFactDto },
      ),
    ).rejects.toBeDefined();

    // And each fact is independently versioned and scoped with its own
    // authority and history
    expect(corrected).toMatchObject({ fact_kind: 'finding', fact_version: 2 });
    for (const kind of kinds) {
      const list = await facts.listFacts(
        TENANT_A,
        MASTER,
        incidentId,
        kind,
        100,
      );
      expect(list.map((f) => f.fact_version)).toEqual(
        kind === 'finding' ? [2, 1] : [1],
      );
      expect(list.every((f) => f.authority_actor === MASTER)).toBe(true);
    }
    expect(db.audits('conduct.case_fact.recorded')).toHaveLength(
      kinds.length + 1,
    );

    // And a mutation from another tenant or leaf cannot replace those facts
    const before = db.rows('conduct_case_facts').length;
    db.seed('user_roles', {
      user_id: MASTER,
      tenant_id: TENANT_B,
      role: 'discipline_master',
      organization_id: S1,
    });
    expect(
      (
        await refusal(
          facts.recordFact(
            TENANT_B,
            MASTER,
            incidentId,
            factDto('finding', 7691),
          ),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await refusal(
          facts.recordFact(
            TENANT_A,
            ADMIN_S2,
            incidentId,
            factDto('finding', 7692),
          ),
        )
      ).status,
    ).toBe(404);
    expect(db.rows('conduct_case_facts')).toHaveLength(before);
    expect(db.rows('behavior_incidents')[0].status).toBe('allegation');
  });
  it('BP-BLUEPRINT-0738-AC-001: Witness statements and attachments need their own purpose and custody', async () => {
    // Given general incident access
    const db = world();
    const { incidentId } = await recordIntake(db);
    db.rows('behavior_incidents')[0].witnesses = 'SENTINEL-WITNESS note';
    db.seed('disciplinary_hearings', {
      tenant_id: TENANT_A,
      incident_id: incidentId,
      hearing_date: new Date('2026-11-11T00:00:00Z'),
      witness_statements: 'SENTINEL-WITNESS statement',
    });
    grantPurpose(db, MASTER, 'allegation');
    // And an evidence attachment under immutable object custody
    const custody = new ConductEvidenceCustodyService(db.client());
    const chain = new ConductEvidenceChainService(db.client());
    const disclosure = new ConductEvidenceDisclosureService(db.client());
    const item = await custody.register(
      TENANT_A,
      MASTER,
      incidentId,
      {
        intent_id: uuid(7801),
        reference_type: 'image',
        object_digest: sha('a'),
      },
      NOW,
    );
    expect(item.custody).toEqual([
      expect.objectContaining({ seq: 1, kind: 'ingested' }),
    ]);

    // When witness statements are requested through general incident access
    const witnesses = new ConductWitnessStatementService(db.client());
    // Then the purpose partition denies the witness request
    expect(
      await refusal(
        witnesses.listWitnessStatements(TENANT_A, MASTER, incidentId, {}, NOW),
      ),
    ).toEqual({ status: 403, code: 'PURPOSE_NOT_GRANTED' });
    expect(db.audits('conduct.witness.disclosed')).toHaveLength(0);
    // ... protected evidence is not disclosed through general access either.
    expect(
      await refusal(
        disclosure.disclose(TENANT_A, MASTER, item.id, sha('a'), NOW),
      ),
    ).toEqual({ status: 403, code: 'PURPOSE_NOT_GRANTED' });
    grantPurpose(db, MASTER, 'witness');
    grantPurpose(db, MASTER, 'protected_evidence');
    const page = await witnesses.listWitnessStatements(
      TENANT_A,
      MASTER,
      incidentId,
      {},
      NOW,
    );
    expect(page.items).toEqual([
      expect.objectContaining({ statements: 'SENTINEL-WITNESS statement' }),
    ]);

    // When the attachment is substituted, quarantined, or its chain breaks
    // Then the tamper or gap is detected and disclosure or substitution is refused
    expect(
      await refusal(
        disclosure.disclose(TENANT_A, MASTER, item.id, sha('b'), NOW),
      ),
    ).toEqual({ status: 422, code: 'CUSTODY_BROKEN' });
    await chain.appendCustody(
      TENANT_A,
      MASTER,
      item.id,
      { intent_id: uuid(7802), kind: 'quarantined', object_digest: sha('a') },
      NOW,
    );
    expect(
      await refusal(
        disclosure.disclose(TENANT_A, MASTER, item.id, sha('a'), NOW),
      ),
    ).toEqual({ status: 422, code: 'DISCLOSURE_DENIED' });
    await chain.appendCustody(
      TENANT_A,
      MASTER,
      item.id,
      { intent_id: uuid(7803), kind: 'released', object_digest: sha('a') },
      NOW,
    );
    expect(
      await disclosure.disclose(TENANT_A, MASTER, item.id, sha('a'), NOW),
    ).toEqual({ evidence_id: item.id, object_digest: sha('a') });

    // And correction preserves lawful originals
    await chain.appendCustody(
      TENANT_A,
      MASTER,
      item.id,
      {
        intent_id: uuid(7804),
        kind: 'correction_appended',
        object_digest: sha('c'),
      },
      NOW,
    );
    const corrected = await chain.readCustody(TENANT_A, MASTER, item.id);
    expect(corrected.chain_ok).toBe(true);
    expect(corrected.events.map((e) => [e.seq, e.kind])).toEqual([
      [1, 'ingested'],
      [2, 'quarantined'],
      [3, 'released'],
      [4, 'correction_appended'],
    ]);
    expect(corrected.events[0]).toMatchObject({ object_digest: sha('a') });

    // A stored custody event is rewritten out of band: the gap is attributable.
    const events = db.rows('conduct_custody_events');
    events[1].object_digest = sha('f');
    const broken = await chain.readCustody(TENANT_A, MASTER, item.id);
    expect(broken).toMatchObject({ chain_ok: false, broken_at: 2 });
    expect(
      await refusal(
        disclosure.disclose(TENANT_A, MASTER, item.id, sha('c'), NOW),
      ),
    ).toEqual({ status: 422, code: 'CUSTODY_BROKEN' });
    expect(
      (
        await refusal(
          chain.appendCustody(
            TENANT_A,
            MASTER,
            item.id,
            {
              intent_id: uuid(7805),
              kind: 'correction_appended',
              object_digest: sha('d'),
            },
            NOW,
          ),
        )
      ).status,
    ).toBe(422);
    // ... and the originals and the gap stay for review.
    expect(db.rows('conduct_custody_events')).toHaveLength(4);
    expect(db.rows('conduct_evidence_items')).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0741-AC-001: School-admin and guardian roles do not see every partition', async () => {
    const db = world();
    const { incidentId } = await recordIntake(db);
    const SCHOOL_ADMIN = uuid(8001);
    db.seed('user_roles', {
      user_id: SCHOOL_ADMIN,
      tenant_id: TENANT_A,
      role: 'admin',
      organization_id: S1,
    });
    const list = new ConductCaseListService(db.client());
    const witnesses = new ConductWitnessStatementService(db.client());

    // Given a school administrator and a guardian without purpose grants
    // When all conduct partitions are requested
    // Then the school-admin role alone discloses no case and no partition
    expect(await list.listCases(TENANT_A, SCHOOL_ADMIN, {}, NOW)).toEqual({
      items: [],
      next_cursor: null,
    });
    expect(
      await refusal(
        witnesses.listWitnessStatements(
          TENANT_A,
          SCHOOL_ADMIN,
          incidentId,
          {},
          NOW,
        ),
      ),
    ).toEqual({ status: 403, code: 'PURPOSE_NOT_GRANTED' });
    // ... and the guardian role reaches no conduct partition at all.
    expect(
      (await refusal(list.listCases(TENANT_A, GUARDIAN, {}, NOW))).status,
    ).toBe(403);
    expect(
      (
        await refusal(
          witnesses.listWitnessStatements(
            TENANT_A,
            GUARDIAN,
            incidentId,
            {},
            NOW,
          ),
        )
      ).status,
    ).toBe(403);

    // Protected partitions require their exact current purpose grants: an
    // expired, other-school or unknown grant adds nothing.
    grantPurpose(db, SCHOOL_ADMIN, 'witness', {
      expires_at: new Date('2026-11-01T00:00:00Z'),
    });
    grantPurpose(db, SCHOOL_ADMIN, 'safeguarding', { organization_id: S2 });
    grantPurpose(db, SCHOOL_ADMIN, 'everything');
    expect(
      (await list.listCases(TENANT_A, SCHOOL_ADMIN, {}, NOW)).items,
    ).toEqual([]);

    // And only granted partitions are returned
    grantPurpose(db, SCHOOL_ADMIN, 'allegation');
    const page = await list.listCases(TENANT_A, SCHOOL_ADMIN, {}, NOW);
    expect(page.items).toEqual([
      {
        incident_id: incidentId,
        allegation_id: db.rows('conduct_allegations')[0].id,
        learner_status: 'allegation',
        reported_at: '2026-11-09T15:00:00.000Z',
        granted_partitions: ['allegation'],
        withheld_partitions: expect.arrayContaining([
          'witness',
          'protected_evidence',
          'safeguarding',
          'appeal',
        ]),
      },
    ]);
    expect(JSON.stringify(page)).not.toContain('SENTINEL');
    expect(
      await refusal(
        witnesses.listWitnessStatements(
          TENANT_A,
          SCHOOL_ADMIN,
          incidentId,
          {},
          NOW,
        ),
      ),
    ).toEqual({ status: 403, code: 'PURPOSE_NOT_GRANTED' });
  });
  it('BP-BLUEPRINT-0739-AC-001: A hearing cannot be finalized by inferring waiver', async () => {
    const db = world();
    // Given a hearing with an absent learner, a missing accommodation and a
    // conflicted panel
    const c = await hearingCase(db);
    const hearing = () => db.rows('disciplinary_hearings')[0];
    // When the hearing is finalized
    // Then it is refused until approved notice and representation rules exist
    expect(await refusal(finalize(db, c.hearingId))).toEqual({
      status: 422,
      code: 'NOTICE_MISSING',
    });
    // Late notice (after the hearing day) is not bound to the hearing.
    await receipt(db, c.hearingId, 'notice_delivered', {
      accessible: true,
      delivered_on: '2026-11-13',
    });
    expect((await refusal(finalize(db, c.hearingId))).code).toBe(
      'NOTICE_MISSING',
    );
    await receipt(db, c.hearingId, 'notice_delivered', {
      accessible: true,
      delivered_on: '2026-11-10',
    });
    // And absence is not inferred as waiver: silence about the learner refuses.
    expect((await refusal(finalize(db, c.hearingId))).code).toBe(
      'NOTICE_MISSING',
    );
    await receipt(db, c.hearingId, 'absence_recorded', {
      party_role: 'learner',
    });
    expect((await refusal(finalize(db, c.hearingId))).code).toBe(
      'ADVOCATE_UNAVAILABLE',
    );
    await receipt(db, c.hearingId, 'participant_present', {
      party_role: 'advocate',
    });
    await receipt(db, c.hearingId, 'accommodation_required');
    expect((await refusal(finalize(db, c.hearingId))).code).toBe(
      'ACCOMMODATION_MISSING',
    );
    await receipt(db, c.hearingId, 'accommodation_provided');
    // ... and until reasoned findings exist per allegation.
    expect((await refusal(finalize(db, c.hearingId))).code).toBe(
      'REASONS_MISSING',
    );

    // And an impartial current decision maker applies the proof standard per
    // allegation with reason and dissent: the conflicted panel member is refused.
    clearConflict(db, c.incidentId, PANEL, 'decision_maker', true);
    expect(
      (await refusal(decide(db, PANEL, c.hearingId, c.allegationId))).code,
    ).toBe('CONFLICT_DECLARED');
    expect(
      (await refusal(decide(db, REVIEWER, c.hearingId, c.allegationId))).code,
    ).toBe('CONFLICT_UNDECLARED');
    clearConflict(db, c.incidentId, REVIEWER, 'decision_maker');
    expect(
      (
        await refusal(
          decide(db, REVIEWER, c.hearingId, c.allegationId, { reasons: '  ' }),
        )
      ).code,
    ).toBe('REASONS_MISSING');
    expect(
      (
        await refusal(
          decide(db, REVIEWER, c.hearingId, c.allegationId, {
            proof_standard_met: false,
          }),
        )
      ).code,
    ).toBe('PROOF_NOT_MET');
    await decide(db, REVIEWER, c.hearingId, c.allegationId, {
      dissent: 'One member found the CCTV inconclusive.',
    });
    expect(hearing().is_final).toBe(false);
    const finalized = (await finalize(db, c.hearingId)) as Row;
    expect(finalized).toMatchObject({
      is_final: true,
      decision: 'substantiated',
    });

    // And the interval, notice, accommodation and participation are bound to the hearing
    const receipts = db.rows('conduct_hearing_receipts');
    expect(receipts.every((r) => r.hearing_id === c.hearingId)).toBe(true);
    expect(receipts.map((r) => [r.receipt_kind, r.party_role])).toEqual(
      expect.arrayContaining([
        ['absence_recorded', 'learner'],
        ['accommodation_provided', null],
        ['participant_present', 'advocate'],
      ]),
    );
    const [decision] = db.rows('conduct_hearing_allegation_decisions');
    expect(decision).toMatchObject({
      allegation_id: c.allegationId,
      decided_by: REVIEWER,
      proof_standard_met: true,
      dissent: 'One member found the CCTV inconclusive.',
      policy_version_id: db.rows('conduct_policy_versions')[0].id,
    });
    // A finalized hearing takes no further receipt.
    expect(
      (await refusal(receipt(db, c.hearingId, 'accommodation_provided')))
        .status,
    ).toBe(409);
  });

  it('BP-BLUEPRINT-0743-AC-001: A finding is refused without notice or an advocate', async () => {
    // Given accessible notice has not been given
    const db = world();
    const c = await hearingCase(db);
    clearConflict(db, c.incidentId, PANEL, 'decision_maker');
    await decide(db, PANEL, c.hearingId, c.allegationId);
    await receipt(db, c.hearingId, 'notice_delivered', {
      accessible: false,
      delivered_on: '2026-11-10',
    });
    await receipt(db, c.hearingId, 'participant_present', {
      party_role: 'learner',
    });
    await receipt(db, c.hearingId, 'participant_present', {
      party_role: 'advocate',
    });
    // When a finding is finalized
    // Then finalization is refused
    expect(await refusal(finalize(db, c.hearingId))).toEqual({
      status: 422,
      code: 'NOTICE_MISSING',
    });
    expect(db.rows('disciplinary_hearings')[0]).toMatchObject({
      is_final: false,
      decision: null,
    });

    // Given the authorized advocate is unavailable (accessible notice now given)
    const db2 = world();
    const c2 = await hearingCase(db2);
    clearConflict(db2, c2.incidentId, PANEL, 'decision_maker');
    await decide(db2, PANEL, c2.hearingId, c2.allegationId);
    await receipt(db2, c2.hearingId, 'notice_delivered', {
      accessible: true,
      delivered_on: '2026-11-10',
    });
    await receipt(db2, c2.hearingId, 'participant_present', {
      party_role: 'learner',
    });
    await receipt(db2, c2.hearingId, 'absence_recorded', {
      party_role: 'advocate',
    });
    expect(await refusal(finalize(db2, c2.hearingId))).toEqual({
      status: 422,
      code: 'ADVOCATE_UNAVAILABLE',
    });
    expect(db2.rows('disciplinary_hearings')[0].is_final).toBe(false);
    // ... until the fair-process condition is evidenced.
    await receipt(db2, c2.hearingId, 'participant_present', {
      party_role: 'advocate',
    });
    expect(await finalize(db2, c2.hearingId)).toMatchObject({ is_final: true });
  });

  it('BP-BLUEPRINT-0743-FINDING-AC-001: A fully evidenced fair process yields a reasoned decision', async () => {
    // Given a fixture with notice, advocate, impartial current decision maker and evidence
    const db = world();
    const c = await fairFinding(db);
    // Then the evidenced fixture gets a reasoned decision
    expect(db.rows('disciplinary_hearings')[0]).toMatchObject({
      is_final: true,
      decision: 'substantiated',
      decision_rationale: 'Reasoned per allegation.',
    });
    expect(db.rows('conduct_hearing_allegation_decisions')).toEqual([
      expect.objectContaining({
        allegation_id: c.allegationId,
        reasons: 'Two consistent witness accounts and CCTV.',
        decided_by: PANEL,
      }),
    ]);

    // And the other fixtures cannot yield guilt:
    // missing notice or advocate
    const noNotice = world();
    const n = await hearingCase(noNotice);
    clearConflict(noNotice, n.incidentId, PANEL, 'decision_maker');
    await decide(noNotice, PANEL, n.hearingId, n.allegationId);
    await receipt(noNotice, n.hearingId, 'participant_present', {
      party_role: 'advocate',
    });
    expect((await refusal(finalize(noNotice, n.hearingId))).code).toBe(
      'NOTICE_MISSING',
    );
    // a conflicted decision maker
    const conflicted = world();
    const k = await hearingCase(conflicted);
    await fairReceipts(conflicted, k.hearingId);
    clearConflict(conflicted, k.incidentId, PANEL, 'decision_maker', true);
    expect(
      (await refusal(decide(conflicted, PANEL, k.hearingId, k.allegationId)))
        .code,
    ).toBe('CONFLICT_DECLARED');
    expect((await refusal(finalize(conflicted, k.hearingId))).code).toBe(
      'REASONS_MISSING',
    );
    // an unsupported allegation
    const unsupported = world();
    const u = await hearingCase(unsupported);
    await fairReceipts(unsupported, u.hearingId);
    clearConflict(unsupported, u.incidentId, PANEL, 'decision_maker');
    expect(
      (
        await refusal(
          decide(unsupported, PANEL, u.hearingId, u.allegationId, {
            proof_standard_met: false,
          }),
        )
      ).code,
    ).toBe('PROOF_NOT_MET');
    for (const other of [noNotice, conflicted, unsupported]) {
      expect(other.rows('disciplinary_hearings')[0]).toMatchObject({
        is_final: false,
        decision: null,
      });
    }

    // When an allegation is dismissed
    const dismissedWorld = world();
    const x = await hearingCase(dismissedWorld);
    await fairReceipts(dismissedWorld, x.hearingId);
    clearConflict(dismissedWorld, x.incidentId, PANEL, 'decision_maker');
    await decide(dismissedWorld, PANEL, x.hearingId, x.allegationId, {
      decision: 'dismissed',
      reasons: 'Account withdrawn; CCTV shows no contact.',
      proof_standard_met: false,
    });
    await finalize(dismissedWorld, x.hearingId, 'dismissed');
    // Then dismissal preserves only lawfully retained audit and correction
    // history and cannot silently sanction
    expect(dismissedWorld.rows('conduct_allegations')[0]).toMatchObject({
      learner_status: 'allegation',
      narrative: NARRATIVE,
    });
    expect(dismissedWorld.audits('conduct.allegation.decided')).toHaveLength(1);
    grantCapability(dismissedWorld, EXECUTOR, 'conduct_safety_authority');
    clearConflict(dismissedWorld, x.incidentId, EXECUTOR, 'executor');
    expect(
      await refusal(
        new DisciplinaryHearingsService(dismissedWorld.client()).createSanction(
          { tenantId: TENANT_A, actorId: EXECUTOR },
          {
            incident_id: x.incidentId,
            student_id: LEARNER,
            hearing_id: x.hearingId,
            sanction_type: 'detention',
            start_date: '2026-11-16',
          },
          { approvalReference: 'APR-1', approverId: MASTER },
        ),
      ),
    ).toEqual({ status: 422, code: 'FINDING_NOT_VALID' });
    expect(dismissedWorld.rows('disciplinary_sanctions')).toHaveLength(0);
  });
  it('BP-BLUEPRINT-0740-AC-001: Counseling and money obligations stay separate from the sanction', async () => {
    // Given a valid finding or hearing version
    const db = world();
    const c = await fairFinding(db);
    clearConflict(db, c.incidentId, EXECUTOR, 'executor');
    (
      db.rows('conduct_policy_versions')[0].allowed_outcome_types as string[]
    ).push('counseling');
    // When counseling is converted into punishment
    expect(
      (await refusal(imposeSanction(db, c, { sanction_type: 'counseling' })))
        .status,
    ).toBe(422);
    // ... or a floating-point fine is stored on a sanction
    await expect(
      validation.transform(
        {
          incident_id: c.incidentId,
          student_id: LEARNER,
          hearing_id: c.hearingId,
          sanction_type: 'detention',
          approval_reference: 'APR-60-1',
          approver_user_id: MASTER,
          start_date: '2026-11-16',
          fine_amount: 12.5,
        },
        { type: 'body', metatype: CreateSanctionDto },
      ),
    ).rejects.toBeDefined();
    expect(db.rows('disciplinary_sanctions')).toHaveLength(0);

    // And the separately authorized approver approves the exact outcome
    // (the decision maker may not be its executor)
    expect(
      (
        await refusal(
          new DisciplinaryHearingsService(db.client()).createSanction(
            { tenantId: TENANT_A, actorId: PANEL },
            {
              incident_id: c.incidentId,
              student_id: LEARNER,
              hearing_id: c.hearingId,
              sanction_type: 'detention',
              start_date: '2026-11-16',
            },
            { approvalReference: 'APR-60-1', approverId: MASTER },
          ),
        )
      ).status,
    ).toBe(422);
    expect((await refusal(imposeSanction(db, c, {}, EXECUTOR))).code).toBe(
      'SEPARATION_VIOLATION',
    );
    const sanction = (await imposeSanction(db, c)) as Row;
    // Then only the approved exact proportionate outcome, reason, local
    // interval and conditions exist
    expect(db.rows('disciplinary_sanctions')).toHaveLength(1);
    expect(sanction).toMatchObject({
      sanction_type: 'detention',
      hearing_id: c.hearingId,
      approved_by: MASTER,
      imposed_by: EXECUTOR,
      approval_reference: 'APR-60-1',
      duration_days: 2,
      conditions: 'Supervised study hall',
    });
    expect((sanction.start_date as Date).toISOString()).toBe(
      '2026-11-16T00:00:00.000Z',
    );
    expect(sanction.fine_amount).toBeUndefined();

    // And support and exact-money obligations remain distinct records with their own authority
    const obligations = new ConductOutcomeObligationService(db.client());
    const session = db.seed('counseling_sessions', {
      tenant_id: TENANT_A,
      student_id: LEARNER,
    });
    const link = (actor: string, n: number, kind = 'support') =>
      obligations.linkObligation(
        TENANT_A,
        actor,
        sanction.id as string,
        {
          intent_id: uuid(n),
          obligation_kind: kind,
          linked_record_id: session.id,
          reason: 'Anger management support',
        } as never,
        NOW,
      );
    expect((await refusal(link(REVIEWER, 8601, 'financial'))).code).toBe(
      'FINANCIAL_OBLIGATION_DISABLED',
    );
    expect((await refusal(link(REVIEWER, 8602))).code).toBe(
      'PURPOSE_NOT_GRANTED',
    );
    grantPurpose(db, REVIEWER, 'outcome');
    grantPurpose(db, MASTER, 'outcome');
    expect((await refusal(link(MASTER, 8603))).status).toBe(403);
    const linked = await link(REVIEWER, 8604);
    expect(linked).toMatchObject({
      obligation_kind: 'support',
      linked_record_id: session.id,
      approved_by: REVIEWER,
      replayed: false,
    });
    expect(db.rows('conduct_outcome_obligations')).toEqual([
      expect.objectContaining({
        sanction_id: sanction.id,
        obligation_kind: 'support',
      }),
    ]);
    // The sanction itself is unchanged by the support link.
    expect(db.rows('disciplinary_sanctions')[0]).toMatchObject({
      sanction_type: 'detention',
      approved_by: MASTER,
    });

    // And notice, stay, review, appeal and supersession are explicit: a filed
    // appeal stays the sanction until it is decided.
    await fileAppeal(db, c.hearingId);
    expect(
      (await refusal(completeSanction(db, sanction.id as string))).code,
    ).toBe('STAY_ACTIVE');
    expect(db.rows('disciplinary_sanctions')[0].status).not.toBe('completed');
  });

  it('BP-BLUEPRINT-0743-OUTCOME-EXECUTE-AC-001: Execution applies only the approved outcome of a current valid finding', async () => {
    // Given a fair-process finding and valid execution authority
    const valid = world();
    const c = await fairFinding(valid);
    clearConflict(valid, c.incidentId, EXECUTOR, 'executor');
    const sanction = (await imposeSanction(valid, c)) as Row;
    // When execution is attempted for each case
    // Then only the exact approved proportionate outcome is permitted for the valid case
    const done = (await completeSanction(valid, sanction.id as string)) as Row;
    expect(done).toMatchObject({
      id: sanction.id,
      status: 'completed',
      sanction_type: 'detention',
      approved_by: MASTER,
    });
    expect(valid.audits('discipline.sanction.completed')).toHaveLength(1);

    // And the other cases deny before any effect.
    // Missing permission: an executor without a current conflict check.
    const noPermission = world();
    const p = await fairFinding(noPermission);
    clearConflict(noPermission, p.incidentId, EXECUTOR, 'executor');
    const s1 = (await imposeSanction(noPermission, p)) as Row;
    const OTHER_EXEC = uuid(8701);
    noPermission.seed('user_roles', {
      user_id: OTHER_EXEC,
      tenant_id: TENANT_A,
      role: 'discipline_master',
      organization_id: S1,
    });
    expect(
      (
        await refusal(
          completeSanction(noPermission, s1.id as string, OTHER_EXEC),
        )
      ).code,
    ).toBe('CONFLICT_UNDECLARED');
    // An active stay.
    const stayed = world();
    const st = await fairFinding(stayed);
    clearConflict(stayed, st.incidentId, EXECUTOR, 'executor');
    const s2 = (await imposeSanction(stayed, st)) as Row;
    await fileAppeal(stayed, st.hearingId);
    expect(
      (await refusal(completeSanction(stayed, s2.id as string))).code,
    ).toBe('STAY_ACTIVE');
    // An overturned finding.
    const overturned = world();
    const o = await fairFinding(overturned);
    clearConflict(overturned, o.incidentId, EXECUTOR, 'executor');
    const s3 = (await imposeSanction(overturned, o)) as Row;
    const appeal = await fileAppeal(overturned, o.hearingId);
    overturned.seed('public_users', {
      id: REVIEWER,
      tenant_id: TENANT_A,
      deleted_at: null,
    });
    clearConflict(overturned, o.incidentId, REVIEWER, 'appeal_reviewer');
    await decideAppeal(overturned, REVIEWER, appeal.id);
    expect(
      (await refusal(completeSanction(overturned, s3.id as string))).code,
    ).toBe('FINDING_OVERTURNED');
    // A protected-rights conflict: no competent policy governs the school any more.
    const rights = world();
    const r = await fairFinding(rights);
    clearConflict(rights, r.incidentId, EXECUTOR, 'executor');
    const s4 = (await imposeSanction(rights, r)) as Row;
    rights.rows('conduct_policy_versions')[0].effective_until = new Date(
      '2026-11-11T00:00:00Z',
    );
    expect(
      (await refusal(completeSanction(rights, s4.id as string))).status,
    ).toBe(422);
    for (const other of [noPermission, stayed, overturned, rights]) {
      expect(other.rows('disciplinary_sanctions')[0].status).not.toBe(
        'completed',
      );
      expect(other.audits('discipline.sanction.completed')).toHaveLength(0);
    }

    // And correction and restoration use independently authorized forward
    // actions with factual and academic/financial history retained
    const restorations = new ConductRestorationService(overturned.client());
    expect(
      (
        await refusal(
          restorations.record(TENANT_A, REPORTER, appeal.id, {
            intent_id: uuid(8702),
            reasons: 'Detention record withdrawn',
          }),
        )
      ).status,
    ).toBe(403);
    await restorations.record(TENANT_A, MASTER, appeal.id, {
      intent_id: uuid(8703),
      reasons: 'Detention record withdrawn',
    });
    expect(overturned.rows('disciplinary_hearings')[0]).toMatchObject({
      is_final: true,
      decision: 'substantiated',
    });
    expect(overturned.rows('disciplinary_sanctions')).toHaveLength(1);
    expect(
      overturned.rows('conduct_hearing_allegation_decisions'),
    ).toHaveLength(1);

    // And no sanction policy is invented: without a policy nothing is imposed.
    const noPolicy = world();
    const np = await fairFinding(noPolicy);
    clearConflict(noPolicy, np.incidentId, EXECUTOR, 'executor');
    noPolicy.tables.conduct_policy_versions = [];
    expect((await refusal(imposeSanction(noPolicy, np))).status).toBe(422);
    expect(noPolicy.rows('disciplinary_sanctions')).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0743-APPEAL-AC-001: An overturned finding corrects projections without changing protected history', async () => {
    // Given a timely approved appeal on a finding
    const db = world();
    const c = await fairFinding(db);
    clearConflict(db, c.incidentId, EXECUTOR, 'executor');
    const sanction = (await imposeSanction(db, c)) as Row;
    const grade = db.seed('grades', {
      tenant_id: TENANT_A,
      student_id: LEARNER,
      score: '71.50',
    });
    const fee = db.seed('student_fees', {
      tenant_id: TENANT_A,
      student_id: LEARNER,
      amount: '1200.00',
    });
    // And an unavailable channel: approved accessibility or outage exceptions apply
    expect(
      (await refusal(fileAppeal(db, c.hearingId, { channel_available: false })))
        .code,
    ).toBe('CHANNEL_UNAVAILABLE');
    const appeal = await fileAppeal(db, c.hearingId, {
      channel_available: false,
      channel_exception_id: 'outage-2026-11-12',
    });
    expect(db.rows('conduct_appeals')[0]).toMatchObject({
      channel_available: false,
      channel_exception_id: 'outage-2026-11-12',
      window_days_applied: 30,
    });

    // And a stale or conflicted reviewer attempts to decide
    const STALE = uuid(8801);
    db.seed('user_roles', {
      user_id: STALE,
      tenant_id: TENANT_A,
      role: 'principal',
      organization_id: S1,
    });
    db.seed('public_users', {
      id: STALE,
      tenant_id: TENANT_A,
      deleted_at: new Date('2026-11-01T00:00:00Z'),
    });
    clearConflict(db, c.incidentId, STALE, 'appeal_reviewer');
    db.seed('public_users', {
      id: REVIEWER,
      tenant_id: TENANT_A,
      deleted_at: null,
    });
    clearConflict(db, c.incidentId, REVIEWER, 'appeal_reviewer', true);
    // Then the stale or conflicted reviewer is denied
    expect((await refusal(decideAppeal(db, STALE, appeal.id))).status).toBe(
      422,
    );
    expect((await refusal(decideAppeal(db, REVIEWER, appeal.id))).code).toBe(
      'REVIEWER_CONFLICT',
    );
    expect(db.rows('conduct_appeal_decisions')).toHaveLength(0);

    // When the appeal overturns the finding (a current, cleared reviewer)
    clearConflict(
      db,
      c.incidentId,
      REVIEWER,
      'appeal_reviewer',
      false,
      new Date(Date.now() + 1000),
    );
    await decideAppeal(db, REVIEWER, appeal.id);
    const decisions = new ConductAppealDecisionService(db.client());
    // Then the learner projection reflects the corrected decision
    expect(await decisions.projection(TENANT_A, MASTER, appeal.id)).toEqual({
      appeal_id: appeal.id,
      decided: true,
      findingStatus: 'overturned',
      correctedByAppealId: appeal.id,
      historyDecisionIds: [c.hearingId, appeal.id],
    });
    // ... separately authorized service outcomes reflect it: the sanction can
    // no longer execute, and the restoration notice is pending until recorded.
    expect(
      (await refusal(completeSanction(db, sanction.id as string))).code,
    ).toBe('FINDING_OVERTURNED');
    const restorations = new ConductRestorationService(db.client());
    expect(
      await restorations.status(TENANT_A, MASTER, appeal.id),
    ).toMatchObject({
      decision: { outcome: 'overturned' },
      restoration: null,
      restoration_pending: true,
    });
    await restorations.record(TENANT_A, MASTER, appeal.id, {
      intent_id: uuid(8802),
      reasons: 'Detention withdrawn; record annotated',
    });
    expect(
      await restorations.status(TENANT_A, MASTER, appeal.id),
    ).toMatchObject({
      restoration_pending: false,
    });

    // And lawful history is retained and protected academic or financial
    // history is not changed implicitly
    expect(db.rows('disciplinary_hearings')[0]).toMatchObject({
      is_final: true,
      decision: 'substantiated',
    });
    expect(db.rows('conduct_hearing_allegation_decisions')).toHaveLength(1);
    expect(db.rows('disciplinary_sanctions')[0]).toMatchObject({
      id: sanction.id,
      sanction_type: 'detention',
    });
    expect(db.rows('grades')).toEqual([grade]);
    expect(db.rows('student_fees')).toEqual([fee]);
  });
  it('BP-BLUEPRINT-0744-AC-001: Expired or incomplete conduct policy refuses only the dependent decision', async () => {
    // Given a conduct policy past its effective approval
    const db = world();
    db.seed('organizations', { id: S1, tenant_id: TENANT_A });
    const c = await hearingCase(db);
    db.rows('conduct_policy_versions')[0].effective_until = new Date(
      '2026-11-01T00:00:00Z',
    );
    clearConflict(db, c.incidentId, PANEL, 'decision_maker');
    clearConflict(db, c.incidentId, INVESTIGATOR, 'investigator');
    // When an outcome decision relies on the expired policy
    // Then outcomes deny and the missing competent policy is named
    const expired = await decide(db, PANEL, c.hearingId, c.allegationId).catch(
      (e: HttpException) =>
        e.getResponse() as { code: string; message: string },
    );
    expect(expired).toMatchObject({
      code: 'POLICY_MISSING',
      message: 'No approved proof standard is in force for this school',
    });
    const assign = await new ConductInvestigationService(db.client())
      .assign(
        TENANT_A,
        MASTER,
        c.incidentId,
        { intent_id: uuid(9001), investigator_user_id: INVESTIGATOR },
        NOW,
      )
      .catch(
        (e: HttpException) =>
          e.getResponse() as { code: string; message: string },
      );
    expect(assign).toMatchObject({
      code: 'POLICY_MISSING',
      message: 'Conduct policy does not decide: activeConductPolicyVersion',
    });
    // And only the dependent decision refuses: intake, notice and protection go on.
    await receipt(db, c.hearingId, 'notice_delivered', {
      accessible: true,
      delivered_on: '2026-11-10',
    });
    grantCapability(db, SAFETY, 'conduct_safety_authority');
    await new ConductProtectiveMeasureService(db.client()).record(
      TENANT_A,
      SAFETY,
      c.incidentId,
      measureDto() as never,
      NOW,
    );
    expect(db.rows('conduct_hearing_receipts')).toHaveLength(1);
    expect(db.rows('conduct_protective_measures')).toHaveLength(1);
    expect(db.rows('conduct_hearing_allegation_decisions')).toHaveLength(0);
    expect(db.rows('conduct_investigations')).toHaveLength(0);

    // And another policy missing the proof standard or the appeal window
    const incomplete = await new ConductPolicyVersionService(
      db.client(),
    ).create(TENANT_A, MASTER, {
      intent_id: '30000000-0000-4000-8000-000000000744',
      organization_id: S1,
      jurisdiction: 'KE',
      effective_from: '2026-11-05T00:00:00Z',
      allowed_outcome_types: ['warning'],
    } as never);
    expect(incomplete).toMatchObject({
      proof_standard: null,
      appeal_window_days: null,
    });
    expect(
      (await refusal(decide(db, PANEL, c.hearingId, c.allegationId))).code,
    ).toBe('POLICY_MISSING');
    // ... until the exact applicable rule and version is supplied.
    const complete = await new ConductPolicyVersionService(db.client()).create(
      TENANT_A,
      MASTER,
      {
        intent_id: '30000000-0000-4000-8000-000000000745',
        organization_id: S1,
        jurisdiction: 'KE',
        effective_from: '2026-11-06T00:00:00Z',
        proof_standard: 'balance_of_probabilities',
        allowed_outcome_types: ['warning'],
      } as never,
    );
    await decide(db, PANEL, c.hearingId, c.allegationId);
    expect(
      db.rows('conduct_hearing_allegation_decisions')[0].policy_version_id,
    ).toBe(complete.id);
    // A finding under a policy with no appeal window: the appeal is refused,
    // never defaulted.
    await receipt(db, c.hearingId, 'participant_present', {
      party_role: 'learner',
    });
    await receipt(db, c.hearingId, 'participant_present', {
      party_role: 'advocate',
    });
    await finalize(db, c.hearingId);
    const appeal = await fileAppeal(db, c.hearingId).catch(
      (e: HttpException) =>
        e.getResponse() as { code: string; message: string },
    );
    expect(appeal).toMatchObject({
      code: 'POLICY_MISSING',
      message:
        'No conduct policy with an appeal window is in force for this school',
    });
    // And no example or automatic sanction is applied
    expect(db.rows('disciplinary_sanctions')).toHaveLength(0);
    expect(db.rows('conduct_appeals')).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0746-AC-001: Local custom cannot bypass rights or force restorative practice', async () => {
    // Given a request invoking local custom to bypass safeguarding escalation
    const db = world();
    const { incidentId, result } = await recordIntake(db, {
      immediate_danger: true,
    });
    seedPolicy(db);
    const hearing = db.seed('disciplinary_hearings', {
      tenant_id: TENANT_A,
      incident_id: incidentId,
      hearing_date: HEARING_DATE,
      is_final: false,
      decision: null,
    });
    const hearingId = hearing.id as string;
    await fairReceipts(db, hearingId);
    clearConflict(db, incidentId, PANEL, 'decision_maker');
    await decide(db, PANEL, hearingId, result.allegation_id);
    // When the request is processed
    // Then current competent policy governs and the bypass is refused
    expect(await refusal(finalize(db, hearingId))).toEqual({
      status: 422,
      code: 'CONDUCT.RIGHTS.LOCAL_CUSTOM_BYPASS',
    });
    grantCapability(db, SAFETY, 'conduct_safety_authority');
    await new ConductProtectiveMeasureService(db.client()).record(
      TENANT_A,
      SAFETY,
      incidentId,
      measureDto() as never,
      NOW,
    );
    // ... and with no competent policy in force, local custom cannot stand in
    // for the advocacy right in play.
    db.rows('conduct_policy_versions')[0].effective_until = new Date(
      '2026-11-11T00:00:00Z',
    );
    expect(await refusal(finalize(db, hearingId))).toEqual({
      status: 422,
      code: 'CONDUCT.RIGHTS.LOCAL_CUSTOM_BYPASS',
    });
    db.rows('conduct_policy_versions')[0].effective_until = null;

    // And a learner is asked to join a restorative process as the outcome
    // Then restorative participation cannot be coerced
    const hearings = new DisciplinaryHearingsService(db.client());
    for (const outcome of [
      { decision: 'restorative_circle', notes: 'Required circle' },
      {
        decision: 'substantiated',
        notes: 'x',
        sanctionRecommended: 'restorative conference',
      },
    ]) {
      expect(
        await refusal(
          hearings.recordHearingOutcome(
            hearingId,
            { tenantId: TENANT_A, actorId: PANEL },
            outcome,
          ),
        ),
      ).toEqual({ status: 422, code: 'CONDUCT.RESTORATIVE.COERCED' });
    }
    expect(db.rows('disciplinary_hearings')[0].is_final).toBe(false);
    await finalize(db, hearingId);
    clearConflict(db, incidentId, EXECUTOR, 'executor');
    (
      db.rows('conduct_policy_versions')[0].allowed_outcome_types as string[]
    ).push('restorative_meeting');
    expect(
      await refusal(
        imposeSanction(
          db,
          { incidentId, hearingId },
          { sanction_type: 'restorative_meeting' },
        ),
      ),
    ).toEqual({ status: 422, code: 'CONDUCT.RESTORATIVE.COERCED' });
    // ... and is non-retaliatory: no sanction exists for a declined offer.
    expect(db.rows('disciplinary_sanctions')).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0747-AC-001: Offline drafts are encrypted and never replace emergency response', async () => {
    // Given a reporter on a native device in immediate danger with no connection
    const drafts = new ConductOfflineDraftService();
    const intent = uuid(9101);
    const draft = {
      intent_id: intent,
      narrative: NARRATIVE,
      occurredAt: '2026-11-09T10:15:00Z',
      reportedAt: '2026-11-09T15:00:00Z',
    };
    // When the saved draft is validated after a restart (a duplicate copy too)
    const checked = drafts.validate(
      { items: [draft, { ...draft }] } as never,
      new Date('2026-11-09T15:01:00Z'),
    );
    // Then the server never promises background sync as protection
    expect(checked.submitted).toBe(false);
    expect(checked.results).toEqual([
      {
        intent_id: intent,
        valid: false,
        issues: ['DUPLICATE_INTENT_IN_BATCH'],
      },
      {
        intent_id: intent,
        valid: false,
        issues: ['DUPLICATE_INTENT_IN_BATCH'],
      },
    ]);
    expect(JSON.stringify(checked)).not.toContain('SENTINEL');
    expect(
      drafts.validate(
        { items: [draft] } as never,
        new Date('2026-11-09T15:01:00Z'),
      ).results,
    ).toEqual([{ intent_id: intent, valid: true, issues: [] }]);

    // And the submission routes urgent manual or emergency response
    const db = world();
    const submitted = await recordIntake(db, {
      intent_id: intent,
      immediate_danger: true,
    });
    expect(submitted.result).toMatchObject({
      triage_status: 'emergency_escalation',
      manual_response_required: true,
      replayed: false,
    });
    // And submission and unsynced-data recovery states are truthful: a resend
    // after a restart is the same single intake.
    const resent = await recordIntake(db, {
      intent_id: intent,
      immediate_danger: true,
    });
    expect(resent.result).toMatchObject({ replayed: true });
    expect(db.rows('conduct_allegations')).toHaveLength(1);

    // And protected reports never leak across principal, tenant or school partitions
    const otherReporter = uuid(9102);
    db.seed('user_roles', {
      user_id: otherReporter,
      tenant_id: TENANT_A,
      role: 'teacher',
      organization_id: S1,
    });
    const intake = new ConductIntakeService(db.client());
    // A switched principal replaying the draft's intent learns nothing.
    expect(
      await refusal(
        intake.recordAllegation(
          TENANT_A,
          otherReporter,
          intakeDto({ intent_id: intent, immediate_danger: true }),
        ),
      ),
    ).toEqual({ status: 409, code: undefined });
    // A reporter outside the learner's school, or another tenant, is a 404/403.
    expect(
      (
        await refusal(
          intake.recordAllegation(
            TENANT_A,
            ADMIN_S2,
            intakeDto({ intent_id: uuid(9103) }),
          ),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await refusal(
          intake.recordAllegation(
            TENANT_B,
            REPORTER,
            intakeDto({ intent_id: uuid(9104) }),
          ),
        )
      ).status,
    ).toBe(403);
    expect(db.rows('conduct_allegations')).toHaveLength(1);
  });
  // CASES
});
