/**
 * BP-ERROR-CONTRACT-001 row proofs (feature 25). Each title carries the
 * requirement id and its row label. Everything runs through the real
 * HttpExceptionFilter, registry, redaction, policy helper and intent receipt
 * helper; only Prisma is faked.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { DomainException } from './domain.exception';
import { ErrorCode, ERROR_STATUS_MAP } from './error-codes';
import {
  ERROR_CLIENT_TRANSITIONS,
  ERROR_REGISTRY,
  ERROR_RECONCILIATION,
  ERROR_RETRYABILITY,
} from './error-contract.registry';
import {
  classifyFiltered,
  filterException,
} from '../filters/error-envelope.fixture';
import {
  FR004_STATE_CODES,
  IntentIdentity,
  actionsForUnknownProviderOutcome,
  classifyClientAnswer,
  identityRetained,
  intentTransitionAfterFailure,
  presentedFacts,
  preAuthFailureMessageKey,
  registryProblems,
  retryPlanAfterLostResponse,
  sideStateFor,
  SIDE_STATE_SCREENS,
} from '../graph-native-offline-journeys-policy-helper';
import {
  NATIVE_OFFLINE_ADMITTED_OPERATIONS,
  NativeOfflineJourneysHelper,
  registryPage,
} from '../../sync/native-offline-journeys.helper';

const REQ = 'BP-ERROR-CONTRACT-001';
const TENANT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1';
const OTHER_SCHOOL = 'a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2';
const USER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const INTENT = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const EFFECT = 'f0f0f0f0-f0f0-4f0f-8f0f-f0f0f0f0f0f0';
const OTHER_USER = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const ROLE_USERS = [USER, OTHER_USER];
const RECON = '99999999-9999-4999-8999-999999999999';

const openapi = JSON.parse(
  readFileSync(join(__dirname, '../../../openapi.json'), 'utf8'),
) as {
  paths: Record<string, unknown>;
  components: { schemas: Record<string, any> };
};
const schemas = openapi.components.schemas;

function receiptHelper() {
  const row = {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    owner_user_id: USER,
    intent_id: INTENT,
    catalogue_operation_id: 'attendance.commit',
    state: 'committed',
    effect_ids: [EFFECT],
    reconciliation_id: RECON,
    request_digest: 'a'.repeat(64),
    updated_at: new Date('2026-11-10T00:00:00.000Z'),
  };
  const prisma = {
    organizations: {
      findFirst: jest.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve(
          [SCHOOL, OTHER_SCHOOL].includes(where.id) ? { id: where.id } : null,
        ),
      ),
    },
    user_roles: {
      findFirst: jest.fn(
        ({
          where,
        }: {
          where: {
            user_id: string;
            OR: Array<{ organization_id: string | null }>;
          };
        }) =>
          Promise.resolve(
            ROLE_USERS.includes(where.user_id) &&
              where.OR.some((o) =>
                [SCHOOL, OTHER_SCHOOL].includes(o.organization_id as string),
              )
              ? { id: 'role' }
              : null,
          ),
      ),
    },
    native_offline_intent_receipts: {
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          Object.entries(where).every(
            ([k, v]) => (row as Record<string, unknown>)[k] === v,
          )
            ? row
            : null,
        ),
      ),
      create: jest.fn(),
    },
  };
  return { helper: new NativeOfflineJourneysHelper(prisma as never), prisma };
}

const scope = { tenantId: TENANT, organizationId: SCHOOL, userId: USER };

describe(`${REQ} error contract rows`, () => {
  afterEach(() => (NATIVE_OFFLINE_ADMITTED_OPERATIONS as Set<string>).clear());

  it(`${REQ} FR-001: one registry and one envelope are published through the generated OpenAPI and stamped on the emitted failure`, () => {
    expect(Object.keys(openapi.paths)).toContain(
      '/api/v1/sync/native-offline/error-registry',
    );
    // The registry is larger than one page (at most 100): walk every page.
    const published: string[] = [];
    let cursor: string | undefined;
    do {
      const page = registryPage(cursor, 100);
      published.push(...page.items.map((i) => i.code));
      cursor = page.next_cursor ?? undefined;
    } while (cursor);
    expect(published.sort()).toEqual(ERROR_REGISTRY.map((e) => e.code).sort());
    const body = schemas.NativeOfflineJourneysErrorBodyDto;
    expect(body.properties.client_transition.enum).toEqual([
      ...ERROR_CLIENT_TRANSITIONS,
    ]);
    expect(body.properties.retryability.enum).toEqual([...ERROR_RETRYABILITY]);
    expect(body.properties.reconciliation.enum).toEqual([
      ...ERROR_RECONCILIATION,
    ]);
    const emitted = filterException(
      new DomainException(ErrorCode.SYNC_CONFLICT, 'stale'),
    );
    const entry = ERROR_REGISTRY.find(
      (e) => e.code === ErrorCode.SYNC_CONFLICT,
    )!;
    expect(emitted.body.error.client_transition).toBe(entry.client_transition);
    expect(emitted.body.error.message_key).toBe(entry.message_key);
  });

  it(`${REQ} FR-002: every registry entry binds status, namespaced code, key, details, retryability, reconciliation, transition and disclosure`, () => {
    expect(registryProblems(ERROR_REGISTRY)).toEqual([]);
    for (const e of ERROR_REGISTRY) {
      const emitted = filterException(
        new DomainException(e.code as ErrorCode, 'safe'),
      );
      expect(emitted.status).toBe(e.status);
      expect(emitted.body.error.code).toBe(e.code);
      expect(emitted.body.error.retryability).toBe(e.retryability);
      expect(emitted.body.error.reconciliation).toBe(e.reconciliation);
    }
    const broken = {
      ...ERROR_REGISTRY[0],
      message_key: 'NotAKey',
      status: 200,
    };
    expect(registryProblems([broken])).toEqual(
      expect.arrayContaining([
        expect.stringContaining('status'),
        expect.stringContaining('message_key'),
      ]),
    );
  });

  it(`${REQ} FR-003: failure and success are distinct schemas and a failure leaks no stack, token, private id or distinction`, async () => {
    expect(schemas.NativeOfflineJourneysErrorEnvelopeDto).toBeDefined();
    expect(schemas.NativeOfflineJourneysErrorEnvelopeDto).not.toBe(
      schemas.NativeOfflineJourneysIntentStatusDto,
    );
    expect(schemas.NativeOfflineJourneysErrorBodyDto.required).toEqual(
      expect.arrayContaining(['code', 'correlation_id', 'message_key']),
    );
    const token = ['sk', 'live', 'Q1w2E3r4T5y6U7i8'].join('_');
    const r = filterException(
      new Error(
        `boom ${token} for ${INTENT}\n    at Object.<anonymous> (/srv/app.ts:1:1)`,
      ),
    );
    expect(r.status).toBe(500);
    expect(r.raw).not.toContain(token);
    expect(r.raw).not.toContain(INTENT);
    expect(r.raw).not.toMatch(/\bat\s.+\.ts:\d+|stack/);
    expect(r.body.error).not.toHaveProperty('stack');
    expect(r.raw).not.toContain('boom');
    expect(r.body.error.correlation_id).toEqual(expect.any(String));
    const { helper } = receiptHelper();
    const denied = await helper
      .readStatus({ ...scope, userId: OTHER_USER }, INTENT)
      .catch((e: unknown) => filterException(e));
    const absent = await helper
      .readStatus(scope, '12121212-1212-4121-8121-121212121212')
      .catch((e: unknown) => filterException(e));
    const shape = (x: unknown) => {
      const r = x as ReturnType<typeof filterException>;
      const e = { ...r.body.error };
      delete e.correlation_id;
      delete e.request_id;
      return { status: r.status, error: e };
    };
    expect(shape(denied).status).toBe(404);
    expect(shape(denied)).toEqual(shape(absent));
    expect(
      filterException(new ForbiddenException('nope')).body.error,
    ).not.toHaveProperty('stack');
  });

  it(`${REQ} FR-004: each product state keeps a distinct documented status and stable code`, () => {
    const emitted = Object.entries(FR004_STATE_CODES).map(([state, code]) => {
      const exc =
        code === 'VALIDATION.FAILED'
          ? new BadRequestException({
              message: 'Validation failed',
              errors: [],
            })
          : new DomainException(code as ErrorCode, 'safe');
      const r = filterException(exc);
      return [state, r.status, r.body.error.code] as const;
    });
    expect(new Set(emitted.map((e) => e[2])).size).toBe(emitted.length);
    for (const [, status, code] of emitted) {
      const entry = ERROR_REGISTRY.find((e) => e.code === code)!;
      expect(status).toBe(entry.status);
    }
    expect(emitted.find((e) => e[0] === 'validation')![1]).toBe(400);
    expect(emitted.find((e) => e[0] === 'unauthenticated')![1]).toBe(401);
    expect(emitted.find((e) => e[0] === 'conflict_stale_version')![1]).toBe(
      409,
    );
    expect(emitted.find((e) => e[0] === 'rate_limit')![1]).toBe(429);
    expect(emitted.find((e) => e[0] === 'internal_failure')![1]).toBe(500);
    expect(ERROR_STATUS_MAP[ErrorCode.PROVIDER_SERVICE_DEGRADED]).toBe(503);
  });

  it(`${REQ} FR-005: unknown code, version, proxy HTML, malformed, oversized, timeout and lost response decode to typed unavailable or indeterminate outcomes`, () => {
    const json = (body: unknown, status = 409) => {
      const s = JSON.stringify(body);
      return {
        status,
        contentType: 'application/json',
        body: s,
        byteLength: s.length,
      };
    };
    const unknown = classifyClientAnswer(
      json({
        error: {
          code: 'X.NEW',
          correlation_id: 'corr-1234',
          details: { fields: ['a'] },
        },
      }),
      65536,
    );
    expect(unknown).toMatchObject({
      kind: 'unknown_code',
      client_transition: 'unavailable',
      correlation_id: 'corr-1234',
    });
    expect(unknown.details).toEqual({ fields: ['a'] });
    expect(
      classifyClientAnswer(
        json({
          error: {
            code: 'SYNC.CONFLICT',
            envelope_version: 9,
            correlation_id: 'c-12345678',
          },
        }),
        65536,
      ).kind,
    ).toBe('unsupported_envelope_version');
    expect(
      classifyClientAnswer(
        {
          status: 200,
          contentType: 'text/html',
          body: '<html>portal</html>',
          byteLength: 19,
        },
        65536,
      ).kind,
    ).toBe('non_json');
    expect(
      classifyClientAnswer(
        {
          status: 500,
          contentType: 'application/json',
          body: '{oops',
          byteLength: 5,
        },
        65536,
      ).kind,
    ).toBe('malformed');
    expect(
      classifyClientAnswer(
        {
          status: 500,
          contentType: 'application/json',
          body: '{}',
          byteLength: 70000,
        },
        65536,
      ).kind,
    ).toBe('oversized');
    expect(classifyClientAnswer({ status: null }, 65536)).toMatchObject({
      kind: 'timeout',
      client_transition: 'retry_later',
    });
    expect(
      classifyClientAnswer(
        { status: null, requestMayHaveArrived: true },
        65536,
      ),
    ).toMatchObject({
      kind: 'lost_response',
      client_transition: 'check_result',
    });
  });

  it(`${REQ} FR-006: 409, 401, timeout and exhausted retry budget keep the intent with preserved work and never report success`, () => {
    const conflict = classifyFiltered(
      filterException(
        new ConflictException({
          code: ErrorCode.SYNC_CONFLICT,
          message: 'stale',
        }),
      ),
    );
    const unauth = classifyFiltered(
      filterException(new DomainException(ErrorCode.AUTH_SESSION_EXPIRED, 'x')),
    );
    const timeout = classifyClientAnswer({ status: null }, 65536);
    const rate = classifyFiltered(
      filterException(new DomainException(ErrorCode.SYNC_QUEUE_FULL, 'x')),
    );
    const t = [
      intentTransitionAfterFailure(conflict, 1, 5),
      intentTransitionAfterFailure(unauth, 1, 5),
      intentTransitionAfterFailure(timeout, 1, 5),
      intentTransitionAfterFailure(rate, 5, 5),
    ];
    expect(t.map((x) => x.next_action)).toEqual([
      'review_conflict',
      'sign_in_again',
      'retry_later',
      'contact_support',
    ]);
    expect(t[3].state).toBe('attention');
    for (const x of t) {
      expect(x.preserve_work).toBe(true);
      expect(x.delete_intent).toBe(false);
      expect(x.report_success).toBe(false);
    }
    for (const o of [conflict, unauth, timeout, rate])
      expect(o.deleteIntent).toBe(false);
  });

  it(`${REQ} FR-007: unauthorized, revoked, disabled, unsupported and degraded render different actions and online facts prove nothing`, () => {
    const codes = [
      ErrorCode.AUTH_SESSION_EXPIRED,
      ErrorCode.AUTH_ACCESS_REVOKED,
      ErrorCode.RELEASE_OPERATION_DISABLED,
      ErrorCode.APP_VERSION_UNSUPPORTED,
      ErrorCode.PROVIDER_SERVICE_DEGRADED,
    ];
    const states = codes.map((c) =>
      sideStateFor(
        classifyFiltered(filterException(new DomainException(c, 'x'))),
      )!,
    );
    expect(new Set(states).size).toBe(5);
    expect(
      new Set(states.map((s) => SIDE_STATE_SCREENS[s].primary_action)).size,
    ).toBe(5);
    expect(
      presentedFacts({
        interfaceOnline: true,
        backendAnswered: false,
        pushReceived: true,
        authenticatedReadConfirmed: false,
        providerAccepted: true,
        settlementConfirmed: false,
      }),
    ).toEqual({ backendReachable: false, read: false, settled: false });
  });

  it(`${REQ} FR-008: validation names safe fields, pre-auth copy is account-blind and an unknown outcome never offers a charge again`, () => {
    const r = filterException(
      new BadRequestException({
        message: 'Validation failed',
        errors: [{ field: 'status', constraints: { isIn: 'bad' } }],
      }),
    );
    expect(r.body.error.details).toEqual({ fields: ['status'] });
    expect(r.body.error.client_transition).toBe('show_field_errors');
    expect(preAuthFailureMessageKey(true)).toBe(
      preAuthFailureMessageKey(false),
    );
    const actions = actionsForUnknownProviderOutcome();
    expect(actions).toContain('check_result');
    expect(actions.join(' ')).not.toMatch(/retry|charge|pay/);
    const indeterminate = filterException(
      new DomainException(ErrorCode.IDEMPOTENCY_OUTCOME_INDETERMINATE, 'x'),
    );
    expect(indeterminate.body.error.client_transition).toBe('check_result');
    expect(indeterminate.body.error.retryable).toBe(false);
  });

  it(`${REQ} FR-009: after a lost response the same intent, effects and reconciliation identity persist and no new key is allowed`, async () => {
    (NATIVE_OFFLINE_ADMITTED_OPERATIONS as Set<string>).add(
      'attendance.commit',
    );
    const { helper, prisma } = receiptHelper();
    const dto = {
      intent_id: INTENT,
      catalogue_operation_id: 'attendance.commit',
      organization_id: SCHOOL,
      request_digest: 'a'.repeat(64),
    };
    const first = await helper.registerIntent(scope, dto);
    const replay = await helper.registerIntent(scope, dto);
    expect(replay).toEqual(first);
    expect(replay.effect_ids).toEqual([EFFECT]);
    expect(replay.reconciliation_id).toBe(RECON);
    expect(prisma.native_offline_intent_receipts.create).not.toHaveBeenCalled();
    const status = await helper.readStatus(scope, INTENT);
    expect(status.reconciliation_id).toBe(RECON);
    await expect(
      helper.registerIntent(scope, { ...dto, request_digest: 'b'.repeat(64) }),
    ).rejects.toBeInstanceOf(ConflictException);
    const id: IntentIdentity = {
      intent_id: INTENT,
      idempotency_key: 'key-1',
      effect_ids: [EFFECT],
      reconciliation_id: RECON,
    };
    const plan = retryPlanAfterLostResponse(id, true);
    expect(plan.mode).toBe('read_status');
    expect(plan.new_request_key).toBe(false);
    expect(identityRetained(id, plan.identity)).toBe(true);
    expect(identityRetained(id, { ...id, idempotency_key: 'key-2' })).toBe(
      false,
    );
  });

  it(`${REQ} US-25.1: every registered class decodes in the client, and out-of-scope and missing ids are indistinguishable`, async () => {
    for (const e of ERROR_REGISTRY) {
      const out = classifyFiltered(
        filterException(new DomainException(e.code as ErrorCode, 'safe')),
      );
      expect(out.kind).toBe('registered');
      expect(out.client_transition).toBe(e.client_transition);
    }
    const { helper } = receiptHelper();
    const probe = (s: typeof scope, id: string) =>
      helper.readStatus(s, id).catch((e: unknown) => filterException(e));
    // Each caller passes assertSchoolScope (holds a role) so the refusal comes
    // from the receipt-level tenant/school/owner predicate, not the role gate.
    const notOwner = await probe({ ...scope, userId: OTHER_USER }, INTENT);
    const otherSchoolOwner = await probe(
      { ...scope, organizationId: OTHER_SCHOOL },
      INTENT,
    );
    const otherSchoolStranger = await probe(
      { ...scope, organizationId: OTHER_SCHOOL, userId: OTHER_USER },
      INTENT,
    );
    const otherTenant = await probe(
      { ...scope, tenantId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' },
      INTENT,
    );
    const owned = await helper.readStatus(scope, INTENT);
    expect(owned.intent_id).toBe(INTENT);
    const missing = await probe(scope, '12121212-1212-4121-8121-121212121212');
    const strip = (r: unknown) => {
      const e = { ...(r as ReturnType<typeof filterException>).body.error };
      delete e.correlation_id;
      delete e.request_id;
      return e;
    };
    expect((missing as { status: number }).status).toBe(404);
    for (const denied of [
      notOwner,
      otherSchoolOwner,
      otherSchoolStranger,
      otherTenant,
    ]) {
      expect((denied as { status: number }).status).toBe(404);
      expect(strip(denied)).toEqual(strip(missing));
    }
  });

  it(`${REQ} US-25.2: an error never deletes unresolved work and an exhausted budget moves it to attention, not success`, () => {
    const outcomes = [409, 401, 429, 503, 500].map((status) =>
      classifyClientAnswer(
        {
          status,
          contentType: 'application/json',
          body: JSON.stringify({
            error: { code: 'NOPE', correlation_id: 'corr-1234' },
          }),
          byteLength: 50,
        },
        65536,
      ),
    );
    for (const o of outcomes) {
      const t = intentTransitionAfterFailure(o, 99, 5);
      expect(t.delete_intent).toBe(false);
      expect(t.report_success).toBe(false);
      expect(t.preserve_work).toBe(true);
      expect(t.state).toBe('attention');
    }
  });

  it(`${REQ} US-25.3: five side states map to five screens with five distinct safe actions`, () => {
    const screens = Object.values(SIDE_STATE_SCREENS);
    expect(screens).toHaveLength(5);
    expect(new Set(screens.map((s) => s.primary_action))).toEqual(
      new Set([
        'sign_in',
        'access_removed_contact_admin',
        'not_available_for_your_school',
        'update_the_app',
        'wait_and_check_status',
      ]),
    );
    expect(new Set(screens.map((s) => s.title_key)).size).toBe(5);
  });

  it(`${REQ} US-25.4: a provider success with a lost response resolves by status read on the one identity, never a duplicate conflict`, async () => {
    (NATIVE_OFFLINE_ADMITTED_OPERATIONS as Set<string>).add(
      'attendance.commit',
    );
    const { helper } = receiptHelper();
    const status = await helper.readStatus(scope, INTENT);
    expect(status).toMatchObject({
      intent_id: INTENT,
      effect_ids: [EFFECT],
      reconciliation_id: RECON,
      state: 'committed',
    });
    const replay = await helper.registerIntent(scope, {
      intent_id: INTENT,
      catalogue_operation_id: 'attendance.commit',
      organization_id: SCHOOL,
      request_digest: 'a'.repeat(64),
    });
    expect(replay.effect_ids).toEqual(status.effect_ids);
    const plan = retryPlanAfterLostResponse(
      {
        intent_id: INTENT,
        idempotency_key: 'k1',
        effect_ids: status.effect_ids,
        reconciliation_id: status.reconciliation_id,
      },
      true,
    );
    expect(plan.mode).toBe('read_status');
    expect(plan.new_request_key).toBe(false);
  });
});
