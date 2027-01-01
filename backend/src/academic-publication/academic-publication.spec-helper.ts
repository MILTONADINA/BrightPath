import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import type { AcademicActor } from './academic-publication-actor.helper';
import type * as GradeTargetHelper from './grade-target.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { ACADEMIC_PUBLICATION_OPERATIONS } from '../common/capabilities/academic-publication.capabilities';
import type { AcademicPublicationOperation } from '../common/capabilities/academic-publication.capabilities';

/**
 * In-memory stand-in for the Prisma subset feature 01 uses. It honours the
 * unique keys the services rely on (version chain, intents, one decision per
 * kind), rolls a failed $transaction back, and matches the where-operators the
 * services use. Relation filters and OR branches are treated as satisfied.
 */
type Row = Record<string, unknown>;

const UNIQUE_KEYS: Record<string, string[][]> = {
  grade_versions: [
    ['tenant_id', 'organization_id', 'assessment_id', 'learner_id', 'version'],
  ],
  academic_publication_intents: [
    ['tenant_id', 'organization_id', 'operation_id', 'actor_id', 'intent_id'],
  ],
  grade_reviews: [['grade_version_id', 'kind']],
  grade_publications: [['grade_version_id']],
  grade_current_projections: [
    ['tenant_id', 'organization_id', 'assessment_id', 'learner_id'],
  ],
};

const DEFAULTS: Record<string, () => Row> = {
  grade_versions: () => ({
    acted_at: new Date(),
    appeal_id: null,
    reason: null,
  }),
  grade_publications: () => ({
    published_at: new Date(),
    superseded_by_publication_id: null,
    withdrawn_at: null,
  }),
  grade_appeals: () => ({
    filed_at: new Date(),
    decided_at: null,
    reviewer_id: null,
  }),
};

function same(a: unknown, b: unknown): boolean {
  if (a instanceof Prisma.Decimal || b instanceof Prisma.Decimal) {
    return (
      a !== null &&
      b !== null &&
      a !== undefined &&
      b !== undefined &&
      new Prisma.Decimal(a as Prisma.Decimal.Value).equals(
        b as Prisma.Decimal.Value,
      )
    );
  }
  return a === b;
}

function isOperatorObject(value: unknown): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === 'object' &&
    !(value instanceof Date) &&
    !(value instanceof Prisma.Decimal) &&
    !Array.isArray(value)
  );
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR' || key === 'AND' || cond === undefined) return true;
    if (!(key in row) && isOperatorObject(cond)) return true; // relation filter
    const value = row[key];
    if (!isOperatorObject(cond)) return same(value, cond);
    if ('in' in cond) return (cond.in as unknown[]).some((c) => same(value, c));
    if ('not' in cond)
      return cond.not === null
        ? value !== null && value !== undefined
        : !same(value, cond.not);
    if ('gt' in cond)
      return (value as string | number) > (cond.gt as string | number);
    if ('lt' in cond)
      return (value as string | number) < (cond.lt as string | number);
    return true;
  });
}

function uniqueViolation(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

class FakeTable {
  constructor(
    private readonly db: FakeAcademicDb,
    private readonly name: string,
  ) {}

  private get rows(): Row[] {
    return (this.db.tables[this.name] ??= []);
  }

  private sorted(args: {
    orderBy?: unknown;
    distinct?: string[];
    take?: number;
    where?: Row;
  }): Row[] {
    let out = this.rows.filter((row) => matches(row, args.where));
    const orders = ([] as Row[]).concat(
      (args.orderBy as Row | Row[] | undefined) ?? [],
    );
    for (const order of [...orders].reverse()) {
      const [field, dir] = Object.entries(order)[0];
      out = [...out].sort((a, b) => {
        const av = a[field] as string | number;
        const bv = b[field] as string | number;
        const cmp = av < bv ? -1 : av > bv ? 1 : 0;
        return dir === 'desc' ? -cmp : cmp;
      });
    }
    if (args.distinct) {
      const seen = new Set<string>();
      out = out.filter((row) => {
        const key = args.distinct!.map((f) => String(row[f])).join('|');
        return seen.has(key) ? false : (seen.add(key), true);
      });
    }
    return args.take === undefined ? out : out.slice(0, args.take);
  }

  findFirst = (args: Row = {}) => Promise.resolve(this.sorted(args)[0] ?? null);
  findUnique = (args: Row = {}) =>
    Promise.resolve(this.sorted(args)[0] ?? null);
  findMany = (args: Row = {}) => Promise.resolve(this.sorted(args));
  findFirstOrThrow = (args: Row = {}) => {
    const row = this.sorted(args)[0];
    if (!row) return Promise.reject(new Error(`${this.name} not found`));
    return Promise.resolve(row);
  };

  create = ({ data }: { data: Row }) => {
    const row: Row = {
      id: randomUUID(),
      ...(DEFAULTS[this.name]?.() ?? {}),
      ...data,
    };
    for (const key of UNIQUE_KEYS[this.name] ?? []) {
      if (this.rows.some((r) => key.every((f) => same(r[f], row[f]))))
        return Promise.reject(uniqueViolation());
    }
    this.rows.push(row);
    return Promise.resolve(row);
  };

  updateMany = ({ where, data }: { where: Row; data: Row }) => {
    const hits = this.rows.filter((row) => matches(row, where));
    hits.forEach((row) => Object.assign(row, data));
    return Promise.resolve({ count: hits.length });
  };

  upsert = async ({
    where,
    create,
    update,
  }: {
    where: Row;
    create: Row;
    update: Row;
  }) => {
    const key = Object.values(where)[0] as Row;
    const existing = this.rows.find((row) => matches(row, key));
    if (!existing) return this.create({ data: create });
    for (const [field, value] of Object.entries(update)) {
      existing[field] =
        isOperatorObject(value) && 'increment' in value
          ? (existing[field] as number) + (value.increment as number)
          : value;
    }
    return existing;
  };
}

export class FakeAcademicDb {
  tables: Record<string, Row[]> = {};

  constructor() {
    return new Proxy(this, {
      get: (target, prop: string) => {
        if (prop in target) return (target as unknown as Row)[prop];
        return new FakeTable(target, prop);
      },
    });
  }

  /** The audit chain's per-tenant advisory lock (feature 15 FR-003). */
  $executeRaw = (): Promise<number> => Promise.resolve(1);

  async $transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
    const snapshot = Object.fromEntries(
      Object.entries(this.tables).map(([k, rows]) => [
        k,
        rows.map((r) => ({ ...r })),
      ]),
    );
    try {
      return await fn(this);
    } catch (error) {
      this.tables = snapshot;
      throw error;
    }
  }

  asPrisma(): PrismaService {
    return this as unknown as PrismaService;
  }

  rows(name: string): Row[] {
    return this.tables[name] ?? [];
  }
}

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const ASSESSMENT = '33333333-3333-4333-8333-333333333333';
export const CLASS = '44444444-4444-4444-8444-444444444444';
export const SUBJECT = '55555555-5555-4555-8555-555555555555';
export const LEARNER_A = '66666666-6666-4666-8666-666666666661';
export const LEARNER_B = '66666666-6666-4666-8666-666666666662';
export const TEACHER = '77777777-7777-4777-8777-777777777771';
export const REVIEWER = '77777777-7777-4777-8777-777777777772';
export const PUBLISHER = '77777777-7777-4777-8777-777777777773';

export function actorFor(
  actorId: string,
  operation: AcademicPublicationOperation = ACADEMIC_PUBLICATION_OPERATIONS.GRADE_DRAFT_SAVE,
): AcademicActor {
  return Object.freeze({
    actorId,
    tenantId: TENANT,
    organizationId: SCHOOL,
    roles: Object.freeze(['teacher']),
    // State-machine fixtures stand in for admission. HTTP cases use the live reader.
    requireWriteGrant: () => Promise.resolve(),
    operation,
  });
}

/** Seed one assessment (max 100), a two-learner roster and a signed policy. */
export function seedSchool(
  db: FakeAcademicDb,
  policy: Partial<Row> = {},
): void {
  db.tables.assessments = [
    {
      id: ASSESSMENT,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
      class_section_id: CLASS,
      subject_id: SUBJECT,
      max_marks_exact: new Prisma.Decimal(100),
    },
  ];
  db.tables.student_enrollments = [LEARNER_A, LEARNER_B].map((id) => ({
    id: randomUUID(),
    tenant_id: TENANT,
    student_id: id,
    deleted_at: null,
    status: 'enrolled',
    class_section_id: CLASS,
  }));
  db.tables.academic_publication_policies = [
    {
      id: randomUUID(),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version: 1,
      moderation_required: false,
      appeal_enabled: false,
      appeal_window_days: null,
      appeal_evidence_minimum: null,
      bulk_attendance_enabled: false,
      bulk_grade_draft_enabled: false,
      signed_at: new Date(),
      superseded_at: null,
      ...policy,
    },
  ];
}

export function uuid(): string {
  return randomUUID();
}

/** Let (or refuse) the live-assignment check without the teacher tables. */
export function allowAssignment(allowed = true): jest.SpyInstance {
  // Resolved at call time from the live registry, like the require() it replaces.
  const target = jest.requireActual<typeof GradeTargetHelper>(
    './grade-target.helper',
  );
  return jest
    .spyOn(target, 'assertLiveAssignment')
    .mockImplementation(async () => {
      if (!allowed) {
        const { DomainException, ErrorCode } = await import('../common/errors');
        throw new DomainException(
          ErrorCode.GRADE_ASSIGNMENT_REQUIRED,
          'not assigned',
        );
      }
    });
}

const OPS = ACADEMIC_PUBLICATION_OPERATIONS;

/** Drive both roster learners through draft -> submit -> approve -> publish. */
export async function driveLifecycle(
  db: FakeAcademicDb,
  until: 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'PUBLISHED',
  value = '40',
): Promise<Record<string, string>> {
  const { GradeDraftService } = await import('./grade-draft.service');
  const { GradeSubmissionService } = await import('./grade-submission.service');
  const { GradeReviewService } = await import('./grade-review.service');
  const { GradePublicationService } =
    await import('./grade-publication.service');
  const prisma = db.asPrisma();
  const latest: Record<string, string> = {};
  const bases: { learner_id: string; version: number }[] = [];
  for (const learner of [LEARNER_A, LEARNER_B]) {
    const draft = await new GradeDraftService(prisma).saveDraft(
      actorFor(TEACHER, OPS.GRADE_DRAFT_SAVE),
      ASSESSMENT,
      learner,
      {
        intent_id: uuid(),
        base_version: null,
        value,
        drafted_max_value: '100',
      },
    );
    latest[learner] = draft.id;
    bases.push({ learner_id: learner, version: draft.version });
  }
  if (until === 'DRAFT') return latest;
  const submitted = await new GradeSubmissionService(prisma).submit(
    actorFor(TEACHER, OPS.GRADE_SUBMIT),
    { intent_id: uuid(), assessment_id: ASSESSMENT, base_versions: bases },
  );
  for (const v of submitted.versions) latest[v.learner_id] = v.id;
  if (until === 'SUBMITTED') return latest;
  for (const learner of [LEARNER_A, LEARNER_B]) {
    const approved = await new GradeReviewService(prisma).decide(
      actorFor(REVIEWER, OPS.GRADE_DECIDE),
      latest[learner],
      {
        intent_id: uuid(),
        decision: 'APPROVE',
        reason: 'checked',
        conflict_declared: false,
      },
    );
    latest[learner] = approved.id;
  }
  if (until === 'APPROVED') return latest;
  for (const learner of [LEARNER_A, LEARNER_B]) {
    const published = await new GradePublicationService(prisma).publish(
      actorFor(PUBLISHER, OPS.GRADE_PUBLISH),
      latest[learner],
      { intent_id: uuid(), audience: 'AUTHORIZED_STAFF' },
    );
    latest[learner] = published.id;
  }
  return latest;
}
