import { ExecutionContext, CallHandler, HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { from, lastValueFrom, Observable } from 'rxjs';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { AssessmentDefinitionBindingService } from './assessment-definition-binding.service';
import { AssessmentPolicyVersionsService } from './assessment-policy-versions.service';
import { AcademicStructureRefusalException } from './academic-structure.helper';
import type {
  DefineAssessmentDto,
  PublishAssessmentPolicyDto,
} from './dto/academic-structure.dto';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/**
 * PR #562 finding 1 (IdempotencyInterceptor, backend/src/common). A typed academic refusal raised
 * before the transaction commits proves nothing was written, so the global interceptor must
 * release the Idempotency-Key reservation. The portal keeps its intent key after a refusal, so a
 * stuck reservation blocks recovery even after the cause is fixed. A genuinely indeterminate
 * failure must still keep the reservation. The real interceptor and the real services run here,
 * against an in-memory idempotency_keys table with the same compare-and-set semantics.
 */

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const SUBJECT = '30000000-0000-4000-8000-000000000001';
const YEAR = '80000000-0000-4000-8000-000000000001';
const PERIOD = '40000000-0000-4000-8000-000000000001';
const CLASS_ID = '20000000-0000-4000-8000-000000000001';
const POLICY = '50000000-0000-4000-8000-0000000000a1';
const ACTOR = '60000000-0000-4000-8000-000000000001';
const SCOPE = { tenantWide: false, organizationIds: [ORG] };
const DEFINE_PATH = '/api/v1/academic/assessments';
const POLICY_PATH = '/api/v1/academic/assessment-policies';

const DEFINE_INTENT = 'intent-define-refused-01';
const POLICY_INTENT = 'intent-policy-publish-01';
const INDETERMINATE_INTENT = 'intent-define-indeterminate-01';

type Row = Record<string, unknown>;

function isInFilter(value: unknown): value is { in: unknown[] } {
  return (
    value !== null &&
    typeof value === 'object' &&
    Array.isArray((value as { in?: unknown }).in) &&
    Object.keys(value).length === 1
  );
}

function matches(row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, expected]) => {
    const actual = row[key];
    if (isInFilter(expected)) return expected.in.includes(actual);
    if (
      expected !== null &&
      typeof expected === 'object' &&
      !(expected instanceof Date) &&
      !(expected instanceof Prisma.Decimal)
    ) {
      return (
        actual !== null &&
        typeof actual === 'object' &&
        matches(actual as Row, expected as Row)
      );
    }
    return actual === expected;
  });
}

/** Policy row that is current (open-ended) until a fix closes it. */
function currentPolicyRow(): Row {
  return {
    id: POLICY,
    tenant_id: TENANT,
    organization_id: ORG,
    version: 1,
    effective_from: new Date('2026-01-01T00:00:00.000Z'),
    effective_to: null,
    rounding_policy: 'HALF_UP_2DP',
    required_total: new Prisma.Decimal('100'),
    weights: [
      { component_key: 'test', weight: '30' },
      { component_key: 'exam', weight: '70' },
    ],
    status_semantics: {},
    descriptor_profile_key: null,
  };
}

/**
 * Tx stub for the definition define path. `state.policies` is the school's policy table: the
 * refusal POLICY_NOT_CONFIGURED is caused by an empty table, and fixing it means publishing one.
 */
function definitionTx(state: { policies: Row[]; auditFails: boolean }) {
  const creates = {
    definition: jest.fn(async ({ data }: { data: Row }) => ({ ...data })),
    actors: jest.fn(async ({ data }: { data: Row[] }) => ({
      count: data.length,
    })),
    version: jest.fn(async ({ data }: { data: Row }) => ({
      id: `version-${String(data.version)}`,
      version: data.version,
      supersedes_version: data.supersedes_version,
      policy_version_id: data.policy_version_id,
      max_score: new Prisma.Decimal(String(data.max_score)),
      unit: data.unit,
      weight: new Prisma.Decimal(String(data.weight)),
      assessment_date: data.assessment_date,
    })),
  };
  const tx = staffedAt(
    {
      $queryRaw: jest.fn(async () => [{ id: ORG }]),
      terms: {
        findFirst: jest.fn(async () => ({
          id: PERIOD,
          academic_year_id: YEAR,
        })),
      },
      classes: {
        findFirst: jest.fn(async () => ({ id: CLASS_ID })),
      },
      class_subjects: {
        findFirst: jest.fn(async () => ({ id: 'cs-live' })),
        // FR-002: ACTOR holds the live subject/cohort/period assignment.
        findMany: jest.fn(async () => [{ teacher_id: ACTOR }]),
      },
      assessment_definition_version_actors: {
        createMany: creates.actors,
        findMany: jest.fn(async () => []),
      },
      assessment_policy_versions: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            state.policies.find((r) => matches(r, where)) ?? null,
        ),
      },
      assessment_definitions: {
        findMany: jest.fn(async () => []),
        create: creates.definition,
      },
      assessment_definition_versions: {
        create: creates.version,
      },
      academic_effect_intents: {
        findUnique: jest.fn(async () => null),
        create: jest.fn(async () => ({})),
      },
      ...auditFactsFake(),
      audit_logs: {
        create: jest.fn(async () => {
          if (state.auditFails) throw new Error('audit write interrupted');
          return {};
        }),
      },
    },
    ORG,
  );
  return { tx, creates };
}

/** Policy tx stub for publish: `versions` is the school's version history. */
function policyTx(versions: Row[]) {
  const tx = staffedAt(
    {
      $queryRaw: jest.fn(async () => [{ id: ORG }]),
      assessment_policy_versions: {
        findMany: jest.fn(async ({ where }: { where: Row }) =>
          versions.filter((r) => matches(r, where)),
        ),
        // A STALE_BASE_VERSION refusal carries the current policy for the client to reload.
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            versions.find((r) => matches(r, where)) ?? null,
        ),
        create: jest.fn(async ({ data }: { data: Row }) => ({
          ...data,
          organization_id: ORG,
        })),
      },
      academic_effect_intents: {
        findUnique: jest.fn(async () => null),
        create: jest.fn(async () => ({})),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn(async () => ({})) },
    },
    ORG,
  );
  return tx;
}

/** Mirrors the table semantics the interceptor relies on: unique insert, CAS update/delete. */
function installIdempotencyTable() {
  const store = new Map<string, { response: unknown; expires_at: Date }>();
  const equalsExpected = (
    row: { response: unknown } | undefined,
    want: unknown,
  ) => !!row && JSON.stringify(row.response) === JSON.stringify(want);
  const prisma = {
    idempotency_keys: {
      create: jest.fn(async ({ data }: { data: Row }) => {
        if (store.has(data.key as string)) {
          throw Object.assign(new Error('unique'), { code: 'P2002' });
        }
        store.set(data.key as string, {
          response: data.response,
          expires_at: data.expires_at as Date,
        });
        return {};
      }),
      findFirst: jest.fn(
        async ({ where }: { where: { key: string } }) =>
          store.get(where.key) ?? null,
      ),
      update: jest.fn(
        async ({ where, data }: { where: { key: string }; data: Row }) => {
          const row = store.get(where.key);
          store.set(where.key, { ...(row as object), ...data } as never);
          return {};
        },
      ),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { key: string; response: { equals: unknown } };
          data: Row;
        }) => {
          const row = store.get(where.key);
          if (!equalsExpected(row, where.response.equals)) return { count: 0 };
          store.set(where.key, { ...(row as object), ...data } as never);
          return { count: 1 };
        },
      ),
      deleteMany: jest.fn(
        async ({
          where,
        }: {
          where: { key: string; response: { equals: unknown } };
        }) => {
          const row = store.get(where.key);
          if (!equalsExpected(row, where.response.equals)) return { count: 0 };
          store.delete(where.key);
          return { count: 1 };
        },
      ),
    },
  };
  staffedAt(prisma, ORG);
  return { prisma, store };
}

function storageKey(path: string, intent: string): string {
  return `${TENANT}:POST:${path}:${intent}`;
}

function context(
  path: string,
  intent: string,
  body: unknown,
): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        method: 'POST',
        headers: { 'idempotency-key': intent },
        path,
        url: path,
        user: { sub: ACTOR, tenant_id: TENANT },
        body,
        query: {},
        params: {},
      }),
    }),
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
  } as unknown as ExecutionContext;
}

/** Runs one request through the real global interceptor around `work`. */
function runThrough(
  interceptor: IdempotencyInterceptor,
  ctx: ExecutionContext,
  work: () => Promise<unknown>,
): Promise<unknown> {
  const handler: CallHandler = {
    handle: (): Observable<unknown> => from(work()),
  };
  return lastValueFrom(interceptor.intercept(ctx, handler));
}

async function rejectionOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected the request to be refused');
}

function codeOf(error: unknown): unknown {
  if (error instanceof HttpException) {
    const body = error.getResponse() as { code?: unknown };
    return body.code;
  }
  return undefined;
}

const defineDto = (): DefineAssessmentDto =>
  ({
    organization_id: ORG,
    period_id: PERIOD,
    subject_id: SUBJECT,
    cohort_id: CLASS_ID,
    component_key: 'test',
    policy_version_id: POLICY,
    max_score: '20',
    unit: 'marks',
    weight: '30',
    assessment_date: '2026-03-01',
    responsible_actor_ids: [ACTOR],
  }) as DefineAssessmentDto;

const policyDto = (): PublishAssessmentPolicyDto =>
  ({
    organization_id: ORG,
    effective_from: '2026-09-01',
    rounding_policy: 'HALF_UP_2DP',
    required_total: '100',
    weights: [
      { component_key: 'test', weight: '30' },
      { component_key: 'exam', weight: '70' },
    ],
    status_semantics: {},
  }) as PublishAssessmentPolicyDto;

describe('PR #562 finding 1: a typed refusal releases the intent reservation', () => {
  it('finding-1: define refused by POLICY_NOT_CONFIGURED releases the key; the same key succeeds once the policy is published', async () => {
    const { prisma, store } = installIdempotencyTable();
    const interceptor = new IdempotencyInterceptor(prisma as never);
    const state = { policies: [] as Row[], auditFails: false };
    const { tx, creates } = definitionTx(state);
    const service = new AssessmentDefinitionBindingService({
      $transaction: (fn: (t: unknown) => Promise<unknown>) => fn(tx),
    } as never);
    const ctx = () => context(DEFINE_PATH, DEFINE_INTENT, defineDto());
    const define = () =>
      service.define(ACTOR, defineDto(), SCOPE, TENANT, DEFINE_INTENT);

    const refused = await rejectionOf(runThrough(interceptor, ctx(), define));
    expect(refused).toBeInstanceOf(AcademicStructureRefusalException);
    expect(codeOf(refused)).toBe('ASSESSMENT_POLICY_NOT_CONFIGURED');
    expect(store.has(storageKey(DEFINE_PATH, DEFINE_INTENT))).toBe(false);

    // Fix the cause: the school publishes its policy. The retry uses the SAME intent key.
    state.policies.push(currentPolicyRow());
    const created = await runThrough(interceptor, ctx(), define);
    expect(created).toMatchObject({ version: 1 });
    expect(creates.version).toHaveBeenCalledTimes(1);
  });

  it('finding-1: publish refused by STALE_BASE_VERSION releases the key so a retry reaches the service again', async () => {
    const { prisma, store } = installIdempotencyTable();
    const interceptor = new IdempotencyInterceptor(prisma as never);
    const versions = [currentPolicyRow()];
    const tx = policyTx(versions);
    const service = new AssessmentPolicyVersionsService({
      $transaction: (fn: (t: unknown) => Promise<unknown>) => fn(tx),
    } as never);
    const publish = () =>
      service.publish(ACTOR, policyDto(), SCOPE, TENANT, POLICY_INTENT);
    const ctx = () => context(POLICY_PATH, POLICY_INTENT, policyDto());

    const first = await rejectionOf(runThrough(interceptor, ctx(), publish));
    expect(first).toBeInstanceOf(AcademicStructureRefusalException);
    expect(codeOf(first)).toBe('STALE_BASE_VERSION');
    expect(store.has(storageKey(POLICY_PATH, POLICY_INTENT))).toBe(false);

    // The retry with the same key is executed again and refused by the service, not by a
    // stuck reservation: the 409 IDEMPOTENCY_OUTCOME_INDETERMINATE must never appear.
    const second = await rejectionOf(runThrough(interceptor, ctx(), publish));
    expect(codeOf(second)).toBe('STALE_BASE_VERSION');
    expect(tx.assessment_policy_versions.create).not.toHaveBeenCalled();
  });

  it('finding-1: a genuinely indeterminate define failure keeps the reservation and refuses the retry', async () => {
    const { prisma, store } = installIdempotencyTable();
    const interceptor = new IdempotencyInterceptor(prisma as never);
    const state = { policies: [currentPolicyRow()], auditFails: true };
    const { tx, creates } = definitionTx(state);
    const service = new AssessmentDefinitionBindingService({
      $transaction: (fn: (t: unknown) => Promise<unknown>) => fn(tx),
    } as never);
    const define = () =>
      service.define(ACTOR, defineDto(), SCOPE, TENANT, INDETERMINATE_INTENT);
    const ctx = () => context(DEFINE_PATH, INDETERMINATE_INTENT, defineDto());

    const failure = await rejectionOf(runThrough(interceptor, ctx(), define));
    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(AcademicStructureRefusalException);
    // The claim is promoted, not deleted: the outcome is unknown.
    expect(
      store.get(storageKey(DEFINE_PATH, INDETERMINATE_INTENT))?.response,
    ).toMatchObject({ __idempotencyIndeterminate: true });

    state.auditFails = false;
    const retry = await rejectionOf(runThrough(interceptor, ctx(), define));
    expect(codeOf(retry)).toBe('IDEMPOTENCY_OUTCOME_INDETERMINATE');
    expect(creates.definition).toHaveBeenCalledTimes(1);
  });
});
