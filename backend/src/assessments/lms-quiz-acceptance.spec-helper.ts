/**
 * BPB-LMS-QUIZ-MODEL acceptance world for the Test Coverage Map anchors
 * (D3 server primitives, D4 joined journey, D5 acceptance).
 *
 * A stateful in-memory Prisma stand-in for the quiz tables: real where /
 * orderBy / distinct / take semantics, the migration's unique keys (raised as
 * P2002), its append-only guards, and serialized transactions with rollback.
 * Every lms-quiz service and helper runs unmodified on top of it. Two drivers
 * reach those services: `serviceDriver` (D3: the services directly) and
 * `controllerDriver` (D4: the real controllers behind the real global
 * ValidationPipe and ParseUUIDPipe).
 *
 * Excluded from coverage and from the build (`*.spec-helper.ts`).
 */
import {
  BadRequestException,
  ParseUUIDPipe,
  ValidationPipe,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as teacherAssignments from '../teacher/teacher-effective-assignment.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { LmsQuizCapability } from '../common/capabilities/lms-quiz-model.capabilities';
import { LmsQuizAuthoringService } from './lms-quiz-authoring.service';
import { LmsQuizQuestionsService } from './lms-quiz-questions.service';
import { LmsQuizKeysService } from './lms-quiz-keys.service';
import { LmsQuizAttemptsService } from './lms-quiz-attempts.service';
import { LmsQuizModelController } from './lms-quiz-model.controller';
import { LmsQuizKeysController } from './lms-quiz-keys.controller';
import { LmsQuizAttemptsController } from './lms-quiz-attempts.controller';
import { createQuizVersion } from './lms-quiz-version.helper';
import { resolveLearner, type LearnerScope } from './lms-quiz-attempt.helper';
import {
  LmsQuizAnswerSaveDto,
  LmsQuizAttemptAllocateDto,
  LmsQuizCreateDto,
  LmsQuizKeyReadQueryDto,
  LmsQuizKeyWriteDto,
  LmsQuizPolicyBindDto,
  LmsQuizQuestionCreateDto,
  LmsQuizReorderDto,
} from './dto/lms-quiz-model.dto';

export const uuid = (n: number): string =>
  `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

export const T = uuid(0x1);
export const X = uuid(0xa1);
export const Y = uuid(0xb2);
export const USER_TEACHER = uuid(0x11);
export const USER_EXAMINER = uuid(0x12);
export const USER_LEARNER = uuid(0x13);
export const USER_TEACHER_Y = uuid(0x14);
export const STUDENT_L = uuid(0x51);
export const CLASS_7A = uuid(0x21);
export const CLASS_Y = uuid(0x22);
export const SUBJECT_X = uuid(0x31);
export const SUBJECT_Y = uuid(0x32);
export const OFFERING = uuid(0x41);

const UNIQUE_KEYS: Record<string, string[][]> = {
  lms_quizzes: [['tenant_id', 'intent_id']],
  lms_quiz_policy_versions: [
    ['tenant_id', 'intent_id'],
    ['quiz_id', 'version_no'],
  ],
  lms_questions: [['tenant_id', 'intent_id']],
  lms_question_keys: [
    ['tenant_id', 'intent_id'],
    ['question_id', 'version_no'],
  ],
  lms_question_explanations: [['tenant_id', 'intent_id'], ['question_id']],
  lms_quiz_versions: [
    ['tenant_id', 'intent_id'],
    ['quiz_id', 'version_no'],
  ],
  lms_quiz_attempts: [
    ['tenant_id', 'intent_id'],
    [
      'tenant_id',
      'organization_id',
      'quiz_version_id',
      'student_id',
      'attempt_no',
    ],
  ],
  lms_attempt_transitions: [['attempt_id', 'version_no']],
  lms_answer_entries: [
    ['tenant_id', 'intent_id'],
    ['attempt_id', 'question_id', 'sequence_no'],
  ],
  lms_attempt_receipts: [['attempt_id']],
};

/** Tables the migration guards with BEFORE UPDATE OR DELETE append-only triggers. */
const APPEND_ONLY = new Set([
  'lms_quiz_policy_versions',
  'lms_question_keys',
  'lms_quiz_versions',
  'lms_attempt_transitions',
  'lms_answer_entries',
  'lms_attempt_receipts',
  'lms_quiz_audit_events',
]);

const DEFAULTS: Record<string, Record<string, unknown>> = {
  lms_quizzes: { status: 'DRAFT', row_version: 1, offering_id: null },
  lms_questions: { version_no: 1 },
  lms_quiz_attempts: { status: 'AUTHORIZED', row_version: 1 },
  lms_quiz_audit_events: { purpose: null },
};

type Row = Record<string, unknown>;

/** The subset of Prisma read arguments the fake models. */
interface FindArgs {
  where?: Row;
  orderBy?: Row | Row[];
  distinct?: string[];
  select?: Row;
  take?: number;
}

/** Sort columns in the quiz tables are numbers, strings or dates. */
const sortKey = (value: unknown) =>
  (value instanceof Date ? value.getTime() : value) as number | string;

function matches(row: Row, where: Row | undefined): boolean {
  for (const [field, expected] of Object.entries(where ?? {})) {
    if (expected === undefined) continue;
    const actual = row[field];
    if (expected === null) {
      if (actual !== null && actual !== undefined) return false;
    } else if (expected instanceof Date) {
      if (!(actual instanceof Date) || actual.getTime() !== expected.getTime())
        return false;
    } else if (typeof expected === 'object' && !Array.isArray(expected)) {
      // `{ in: [...] }`; nested relation filters (e.g. class_sections) are
      // satisfied by the seeded rows and not modelled.
      if ('in' in expected && !(expected.in as unknown[]).includes(actual))
        return false;
    } else if (actual !== expected) {
      return false;
    }
  }
  return true;
}

function sortRows(rows: Row[], orderBy: Row | Row[] | undefined): Row[] {
  const keys = (
    Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : []
  ).flatMap((o) => Object.entries(o));
  return [...rows].sort((a, b) => {
    for (const [field, dir] of keys) {
      const av = sortKey(a[field]);
      const bv = sortKey(b[field]);
      if (av === bv) continue;
      const cmp = av < bv ? -1 : 1;
      return dir === 'desc' ? -cmp : cmp;
    }
    return 0;
  });
}

function uniqueViolation(): Error {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'world',
  });
}

export class QuizWorld {
  readonly tables: Record<string, Row[]> = {};
  readonly calls: Array<{ table: string; op: string; actor?: string }> = [];
  readonly grants: Record<string, Partial<Record<LmsQuizCapability, string>>> =
    {};
  readonly creatorVersions: Record<string, number> = {};
  readonly learnerVersions: Record<string, number> = {};
  readonly assignments: Record<
    string,
    Array<{ subjectId: string; parentClassId: string }>
  > = {};
  readonly prisma: PrismaService;
  private seq = 0x1000;
  private chain: Promise<unknown> = Promise.resolve();
  private readonly spy: jest.SpyInstance;

  constructor() {
    const prisma: Row = {};
    const names = [
      'profiles',
      'classes',
      'subjects',
      'students',
      'student_enrollments',
      'lms_quiz_audit_events',
      'lms_accommodation_partitions',
      ...Object.keys(UNIQUE_KEYS),
    ];
    for (const name of names) {
      this.tables[name] = [];
      prisma[name] = this.delegate(name);
    }
    prisma.$queryRaw = (
      _parts: TemplateStringsArray,
      tenant: string,
      school: string,
      id: string,
    ) =>
      this.tables.lms_accommodation_partitions.filter(
        (row) =>
          row.tenant_id === tenant &&
          row.organization_id === school &&
          row.id === id,
      );
    prisma.$transaction = (fn: (tx: Row) => Promise<unknown>) => {
      const run = this.chain.then(async () => {
        const snapshot = this.snapshot();
        try {
          return await fn(prisma);
        } catch (error) {
          this.restore(snapshot);
          throw error;
        }
      });
      this.chain = run.catch(() => undefined);
      return run;
    };
    this.prisma = prisma as never;
    this.spy = jest
      .spyOn(teacherAssignments, 'loadEffectiveTeachingAssignments')
      .mockImplementation(((_p: unknown, _t: string, userId: string) =>
        Promise.resolve(this.assignments[userId] ?? [])) as never);
    this.seedSchool();
  }

  nextId(): string {
    this.seq += 1;
    return uuid(this.seq);
  }

  dispose(): void {
    this.spy.mockRestore();
  }

  rows(table: string): Row[] {
    return this.tables[table].map((r) => ({ ...r }));
  }

  private snapshot(): Record<string, Row[]> {
    return Object.fromEntries(
      Object.entries(this.tables).map(([k, v]) => [
        k,
        v.map((r) => ({ ...r })),
      ]),
    );
  }

  private restore(snapshot: Record<string, Row[]>): void {
    for (const [k, v] of Object.entries(snapshot)) this.tables[k] = v;
  }

  private delegate(name: string) {
    const log = (op: string) => this.calls.push({ table: name, op });
    const find = (args: FindArgs = {}) => {
      let rows = sortRows(
        this.tables[name].filter((r) => matches(r, args.where)),
        args.orderBy,
      );
      if (args.distinct) {
        const seen = new Set<string>();
        rows = rows.filter((r) => {
          const key = (args.distinct ?? []).map((f) => r[f]).join('|');
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      }
      // Honour `select` like Prisma: a read returns only the selected columns,
      // so a column the code never selected (e.g. a BigInt monotonic clock)
      // can never leak into a projection through the fake.
      const project = (r: Row): Row =>
        args.select
          ? Object.fromEntries(
              Object.entries(args.select)
                .filter(([, picked]) => picked)
                .map(([field]) => [field, r[field]]),
            )
          : { ...r };
      return (args.take ? rows.slice(0, args.take) : rows).map(project);
    };
    const assertMutable = () => {
      if (APPEND_ONLY.has(name)) throw new Error(`${name} is append-only`);
    };
    return {
      findFirst: (args?: FindArgs) =>
        Promise.resolve((log('findFirst'), find(args)[0] ?? null)),
      findUnique: (args?: FindArgs) =>
        Promise.resolve((log('findUnique'), find(args)[0] ?? null)),
      findMany: (args?: FindArgs) =>
        Promise.resolve((log('findMany'), find(args))),
      count: (args?: FindArgs) =>
        Promise.resolve((log('count'), find(args).length)),
      create: ({ data }: { data: Row }) => {
        log('create');
        const now = new Date();
        const row: Row = {
          id: this.nextId(),
          created_at: now,
          updated_at: now,
          ...DEFAULTS[name],
          ...data,
        };
        for (const key of UNIQUE_KEYS[name] ?? []) {
          if (this.tables[name].some((r) => key.every((f) => r[f] === row[f])))
            return Promise.reject(uniqueViolation());
        }
        this.tables[name].push(row);
        return Promise.resolve({ ...row });
      },
      // assertMutable() throws inside each executor, so a refusal rejects.
      updateMany: ({ where, data }: { where?: Row; data: Row }) =>
        new Promise<{ count: number }>((resolve) => {
          log('updateMany');
          assertMutable();
          const hits = this.tables[name].filter((r) => matches(r, where));
          for (const row of hits) {
            for (const [field, value] of Object.entries(data)) {
              row[field] =
                value && typeof value === 'object' && 'increment' in value
                  ? (row[field] as number) + (value.increment as number)
                  : value;
            }
          }
          resolve({ count: hits.length });
        }),
      update: () =>
        new Promise<null>((resolve) =>
          resolve((log('update'), assertMutable(), null)),
        ),
      delete: () =>
        new Promise<null>((resolve) =>
          resolve((log('delete'), assertMutable(), null)),
        ),
      deleteMany: () =>
        new Promise<{ count: number }>((resolve) =>
          resolve((log('deleteMany'), assertMutable(), { count: 0 })),
        ),
      upsert: () =>
        new Promise<null>((resolve) =>
          resolve((log('upsert'), assertMutable(), null)),
        ),
    };
  }

  private seedSchool(): void {
    const profile = (id: string) => ({ id, tenant_id: T });
    this.tables.profiles.push(
      profile(USER_TEACHER),
      profile(USER_EXAMINER),
      profile(USER_LEARNER),
      profile(USER_TEACHER_Y),
    );
    this.tables.classes.push(
      { id: CLASS_7A, tenant_id: T, organization_id: X },
      { id: CLASS_Y, tenant_id: T, organization_id: Y },
    );
    this.tables.subjects.push(
      { id: SUBJECT_X, tenant_id: T, departments: { organization_id: X } },
      { id: SUBJECT_Y, tenant_id: T, departments: { organization_id: Y } },
    );
    this.tables.lms_accommodation_partitions.push(
      {
        id: 'a0000000-0000-4000-8000-0000000acc01',
        tenant_id: T,
        organization_id: X,
      },
      {
        id: 'a0000000-0000-4000-8000-0000000acc01',
        tenant_id: T,
        organization_id: Y,
      },
    );
    this.tables.students.push({
      id: STUDENT_L,
      profile_id: USER_LEARNER,
      tenant_id: T,
      organization_id: X,
      deleted_at: null,
    });
    this.tables.student_enrollments.push({
      id: this.nextId(),
      tenant_id: T,
      student_id: STUDENT_L,
      status: 'enrolled',
      deleted_at: null,
    });
    this.grants[USER_TEACHER] = { 'lms.quiz.author': X };
    this.grants[USER_TEACHER_Y] = { 'lms.quiz.author': Y };
    this.grants[USER_EXAMINER] = {
      'lms.quiz.key.read': X,
      'lms.quiz.key.write': X,
    };
    this.creatorVersions[USER_TEACHER] = 4;
    this.creatorVersions[USER_TEACHER_Y] = 2;
    this.learnerVersions[STUDENT_L] = 3;
    this.assignments[USER_TEACHER] = [
      { subjectId: SUBJECT_X, parentClassId: CLASS_7A },
    ];
    this.assignments[USER_TEACHER_Y] = [
      { subjectId: SUBJECT_Y, parentClassId: CLASS_Y },
    ];
  }

  ports() {
    return {
      grants: {
        holds: (
          scope: { organizationId: string },
          user: string,
          capability: LmsQuizCapability,
        ) =>
          Promise.resolve(
            this.grants[user]?.[capability] === scope.organizationId,
          ),
      },
      versions: {
        creatorAssignmentVersion: (_t: string, _o: string, user: string) =>
          Promise.resolve(this.creatorVersions[user] ?? null),
        learnerRelationshipVersion: (_t: string, _o: string, student: string) =>
          Promise.resolve(this.learnerVersions[student] ?? null),
      },
    };
  }

  learner(): Promise<LearnerScope> {
    return resolveLearner(this.prisma, USER_LEARNER);
  }
}

// ---------------------------------------------------------------- drivers

/** Each driver answers with what the real controller route returns. */
type Answer<T extends (...args: never[]) => unknown> = ReturnType<T>;
type Model = LmsQuizModelController;
type Keys = LmsQuizKeysController;
type Attempts = LmsQuizAttemptsController;

export interface QuizDriver {
  layer: 'service' | 'controller';
  create(user: string, body: object): Answer<Model['create']>;
  bindPolicy(
    user: string,
    quizId: string,
    body: object,
  ): Answer<Model['bindPolicy']>;
  addQuestion(
    user: string,
    quizId: string,
    body: object,
  ): Answer<Model['addQuestion']>;
  reorder(user: string, quizId: string, body: object): Answer<Model['reorder']>;
  writeKey(
    user: string,
    quizId: string,
    questionId: string,
    body: object,
  ): Answer<Keys['write']>;
  readKey(
    user: string,
    quizId: string,
    questionId: string,
    purpose: string,
  ): Answer<Keys['read']>;
  allocate(
    user: string,
    quizId: string,
    body: object,
  ): Answer<Attempts['allocate']>;
  saveAnswer(
    user: string,
    attemptId: string,
    questionId: string,
    body: object,
  ): Answer<Attempts['save']>;
  getAttempt(user: string, attemptId: string): Answer<Attempts['get']>;
}

function services(world: QuizWorld) {
  const { grants, versions } = world.ports();
  const prisma = world.prisma;
  return {
    authoring: new LmsQuizAuthoringService(prisma, grants, versions),
    questions: new LmsQuizQuestionsService(prisma, grants, versions),
    keys: new LmsQuizKeysService(prisma, grants),
    attempts: new LmsQuizAttemptsService(prisma, versions),
  };
}

/** D3: the server primitives (services) called directly. */
export function serviceDriver(world: QuizWorld): QuizDriver {
  const s = services(world);
  return {
    layer: 'service',
    create: (u, b) => s.authoring.create(u, b as LmsQuizCreateDto),
    bindPolicy: (u, q, b) =>
      s.authoring.bindPolicy(u, q, b as LmsQuizPolicyBindDto),
    addQuestion: (u, q, b) =>
      s.questions.addQuestion(u, q, b as LmsQuizQuestionCreateDto),
    reorder: (u, q, b) => s.questions.reorder(u, q, b as LmsQuizReorderDto),
    writeKey: (u, q, id, b) =>
      s.keys.writeKey(u, q, id, b as LmsQuizKeyWriteDto),
    readKey: (u, q, id, p) => s.keys.readKey(u, q, id, p),
    allocate: (u, q, b) =>
      s.attempts.allocate(u, q, b as LmsQuizAttemptAllocateDto),
    saveAnswer: (u, a, id, b) =>
      s.attempts.saveAnswer(u, a, id, b as LmsQuizAnswerSaveDto),
    getAttempt: (u, a) => s.attempts.getAttempt(u, a),
  };
}

const validation = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const uuidPipe = new ParseUUIDPipe();

export async function dtoBody<T>(
  metatype: new () => T,
  value: unknown,
  type: 'body' | 'query' = 'body',
): Promise<T> {
  return validation.transform(value, { type, metatype }) as Promise<T>;
}

/** Property names the global ValidationPipe options reject (empty when accepted). */
export async function dtoRejects(
  metatype: new () => unknown,
  value: unknown,
): Promise<string[]> {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) =>
      new BadRequestException({ fields: errors.map((e) => e.property) }),
  });
  try {
    await pipe.transform(value, { type: 'body', metatype });
    return [];
  } catch (error) {
    return (
      (error as BadRequestException).getResponse() as { fields: string[] }
    ).fields;
  }
}

const param = (value: string) => uuidPipe.transform(value, { type: 'param' });

/** D4: the real controllers behind the real global pipes. */
export function controllerDriver(world: QuizWorld): QuizDriver {
  const s = services(world);
  const model = new LmsQuizModelController(s.authoring, s.questions);
  const keys = new LmsQuizKeysController(s.keys);
  const attempts = new LmsQuizAttemptsController(s.attempts);
  const req = (sub: string) =>
    ({ user: { sub, tenant_id: 'tenant-quiz-world' } }) as never;
  return {
    layer: 'controller',
    create: async (u, b) =>
      model.create(await dtoBody(LmsQuizCreateDto, b), req(u)),
    bindPolicy: async (u, q, b) =>
      model.bindPolicy(
        await param(q),
        await dtoBody(LmsQuizPolicyBindDto, b),
        req(u),
      ),
    addQuestion: async (u, q, b) =>
      model.addQuestion(
        await param(q),
        await dtoBody(LmsQuizQuestionCreateDto, b),
        req(u),
      ),
    reorder: async (u, q, b) =>
      model.reorder(
        await param(q),
        await dtoBody(LmsQuizReorderDto, b),
        req(u),
      ),
    writeKey: async (u, q, id, b) =>
      keys.write(
        await param(q),
        await param(id),
        await dtoBody(LmsQuizKeyWriteDto, b),
        req(u),
      ),
    readKey: async (u, q, id, p) =>
      keys.read(
        await param(q),
        await param(id),
        await dtoBody(LmsQuizKeyReadQueryDto, { purpose: p }, 'query'),
        req(u),
      ),
    allocate: async (u, q, b) =>
      attempts.allocate(
        await param(q),
        await dtoBody(LmsQuizAttemptAllocateDto, b),
        req(u),
      ),
    saveAnswer: async (u, a, id, b) =>
      attempts.save(
        await param(a),
        await param(id),
        await dtoBody(LmsQuizAnswerSaveDto, b),
        req(u),
        'quiz-world-save-key',
      ),
    getAttempt: async (u, a) => attempts.get(await param(a), req(u)),
  };
}

// ------------------------------------------------------------- fixtures

export function policyBody(world: QuizWorld, overrides: Row = {}): Row {
  const now = Date.now();
  return {
    intent_id: world.nextId(),
    max_score: '10.00',
    score_unit: 'points',
    score_precision: 2,
    scoring_policy_ref: 'scoring/v1',
    publication_policy_ref: 'publication/v1',
    timing_policy_ref: 'timing/v1',
    accommodation_policy_ref: 'a0000000-0000-4000-8000-0000000acc01',
    attempt_policy_ref: 'attempts/v1',
    delivery_policy_ref: 'delivery/v1',
    integrity_policy_ref: 'integrity/v1',
    attempts_allowed: 2,
    explanation_policy: 'NEVER',
    duration_seconds: 600,
    opens_at: new Date(now - 3600_000).toISOString(),
    closes_at: new Date(now + 3600_000).toISOString(),
    opens_inclusive: true,
    closes_inclusive: false,
    local_timezone: 'Africa/Nairobi',
    calendar_version: 'gregorian/2026',
    ...overrides,
  };
}

export interface QuestionSpec {
  question_type: string;
  prompt: string;
  points: string;
  payload: Row;
  key?: Row;
  rubric_ref?: string;
  explanation?: string;
  accessibility?: Row;
}

export const trueFalse = (
  prompt: string,
  points: string,
  extra: Partial<QuestionSpec> = {},
): QuestionSpec => ({
  question_type: 'TRUE_FALSE',
  prompt,
  points,
  payload: {},
  key: { correct: true },
  ...extra,
});

export async function createDraft(
  world: QuizWorld,
  drive: QuizDriver,
  title = 'Quiz 1',
): Promise<string> {
  const quiz = await drive.create(USER_TEACHER, {
    intent_id: world.nextId(),
    title,
    assessment_category_version: 'category/v1',
    class_id: CLASS_7A,
    subject_id: SUBJECT_X,
  });
  return quiz.id;
}

export async function addKeyedQuestion(
  world: QuizWorld,
  drive: QuizDriver,
  quizId: string,
  q: QuestionSpec,
): Promise<string> {
  const added = await drive.addQuestion(USER_TEACHER, quizId, {
    intent_id: world.nextId(),
    question_type: q.question_type,
    prompt: q.prompt,
    points: q.points,
    payload: q.payload,
    accessibility: q.accessibility ?? { text_alternative: q.prompt },
    ...(q.explanation ? { explanation: q.explanation } : {}),
  });
  await drive.writeKey(USER_EXAMINER, quizId, added.id, {
    intent_id: world.nextId(),
    ...(q.key ? { key_payload: q.key } : {}),
    ...(q.rubric_ref ? { rubric_ref: q.rubric_ref } : {}),
  });
  return added.id;
}

/**
 * Publication itself belongs to BPB-LMS-QUIZ-JOURNEY (no route in this
 * feature); it reuses the real createQuizVersion primitive, which this does.
 */
export function publishQuiz(
  world: QuizWorld,
  quizId: string,
  creatorAuthorityCurrent = true,
) {
  const scope = { tenantId: T, organizationId: X, userId: USER_TEACHER };
  return Promise.resolve(
    world.prisma.$transaction(async (tx) => {
      const version = await createQuizVersion(
        tx,
        scope,
        quizId,
        (current) =>
          current.map((q) => ({
            question_id: q.id,
            question_version: q.version_no,
          })),
        world.nextId(),
        creatorAuthorityCurrent,
      );
      await tx.lms_quizzes.updateMany({
        where: {
          id: quizId,
          tenant_id: T,
          organization_id: X,
          status: 'DRAFT',
        },
        data: { status: 'PUBLISHED', row_version: { increment: 1 } },
      });
      return version;
    }),
  );
}

/** A published quiz with the given questions, keys and policy. */
export async function publishedQuiz(
  world: QuizWorld,
  drive: QuizDriver,
  questions: QuestionSpec[],
  policy: Row = {},
) {
  const quizId = await createDraft(world, drive);
  await drive.bindPolicy(USER_TEACHER, quizId, policyBody(world, policy));
  const questionIds: string[] = [];
  for (const q of questions)
    questionIds.push(await addKeyedQuestion(world, drive, quizId, q));
  const version = await publishQuiz(world, quizId);
  return { quizId, questionIds, version };
}

export async function errorOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected a refusal');
}

/** The fields a DomainException or a Nest HTTP exception exposes. */
interface Refusal {
  code?: string;
  details?: Row;
  getResponse?: () => {
    code?: string;
    error?: { code?: string };
    details?: Row;
  };
  getStatus?: () => number;
}

const refusal = (error: unknown): Refusal =>
  typeof error === 'object' && error !== null ? error : {};

/** Code of a DomainException, or the registered code of a Nest HTTP exception. */
export function codeOf(error: unknown): string {
  const e = refusal(error);
  if (e.code) return e.code;
  const response = e.getResponse?.();
  return response?.code ?? response?.error?.code ?? `HTTP_${e.getStatus?.()}`;
}

export function detailsOf(error: unknown): Row {
  const e = refusal(error);
  return e.details ?? e.getResponse?.()?.details ?? {};
}
