/**
 * BPA-NATIVE-OFFLINE-JOURNEYS D5 acceptance (features/feature-25-native-
 * offline-journeys.md). Server half of each acceptance entry, end to end
 * through the real HttpExceptionFilter, the registry, the redaction step and
 * the intent receipt helper, on a two-tenant, two-sibling-school fixture with
 * one authorized teacher and one forbidden actor. The device lane for 0314 and
 * 0390 is apps/flutter/integration_test/native_offline_attention_test.dart.
 */
import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
  HttpException,
} from '@nestjs/common';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import { ERROR_REGISTRY } from './errors/error-contract.registry';
import { HttpExceptionFilter } from './filters/http-exception.filter';
import {
  classifyClientAnswer,
  preAuthFailureMessageKey,
  sideStateFor,
  SIDE_STATE_SCREENS,
} from './graph-native-offline-journeys-policy-helper';
import {
  NATIVE_OFFLINE_ADMITTED_OPERATIONS,
  NativeOfflineJourneysHelper,
} from '../sync/native-offline-journeys.helper';

const TENANT_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const TENANT_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SCHOOL_A1 = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1';
const SCHOOL_A2 = 'a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2';
const TEACHER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const FORBIDDEN = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const INTENT = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

type Body = { error: Record<string, unknown> };

function respond(exception: unknown): {
  status: number;
  body: Body;
  raw: string;
} {
  const json = jest.fn();
  const response = { status: jest.fn(() => ({ json })), setHeader: jest.fn() };
  const request = {
    path: '/api/v1/sync/record/attendance_records',
    url: '/api/v1/sync/record/attendance_records',
    method: 'POST',
    headers: {},
  };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;
  new HttpExceptionFilter().catch(exception, host);
  const body = json.mock.calls[0][0] as Body;
  return {
    status: (response.status.mock.calls[0] as unknown[])[0] as number,
    body,
    raw: JSON.stringify(body),
  };
}

const asAnswer = (r: { status: number; raw: string }) =>
  classifyClientAnswer(
    {
      status: r.status,
      contentType: 'application/json',
      body: r.raw,
      byteLength: r.raw.length,
    },
    64 * 1024,
  );

/** Prisma double: only TEACHER in TENANT_A holds a role at SCHOOL_A1. */
function fixture() {
  const receipts = [
    {
      tenant_id: TENANT_A,
      organization_id: SCHOOL_A1,
      owner_user_id: TEACHER,
      intent_id: INTENT,
      catalogue_operation_id: 'attendance.commit',
      state: 'committed',
      effect_ids: ['f0f0f0f0-f0f0-4f0f-8f0f-f0f0f0f0f0f0'],
      reconciliation_id: '99999999-9999-4999-8999-999999999999',
      request_digest: 'a'.repeat(64),
      updated_at: new Date('2026-11-10T00:00:00.000Z'),
    },
  ];
  const matches =
    (where: Record<string, unknown>) => (r: Record<string, unknown>) =>
      Object.entries(where).every(([k, v]) => r[k] === v);
  const prisma = {
    organizations: {
      findFirst: jest.fn(
        ({ where }: { where: { tenant_id: string; id: string } }) =>
          Promise.resolve(
            [TENANT_A + SCHOOL_A1, TENANT_A + SCHOOL_A2].includes(
              where.tenant_id + where.id,
            )
              ? { id: where.id }
              : null,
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
            tenant_id: string;
            OR: Array<{ organization_id: string | null }>;
          };
        }) =>
          Promise.resolve(
            where.user_id === TEACHER &&
              where.tenant_id === TENANT_A &&
              where.OR.some((o) => o.organization_id === SCHOOL_A1)
              ? { id: 'role' }
              : null,
          ),
      ),
    },
    native_offline_intent_receipts: {
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(receipts.find(matches(where)) ?? null),
      ),
      create: jest.fn(),
    },
  };
  return new NativeOfflineJourneysHelper(prisma as never);
}

describe('feature 25 acceptance (D5, server half)', () => {
  afterEach(() => (NATIVE_OFFLINE_ADMITTED_OPERATIONS as Set<string>).clear());

  it('acceptance: BP-ERROR-CONTRACT-AC-001: Generated TypeScript/Dart compatibility and end-to-end tests exercise every registered', async () => {
    // Every registered class leaves the filter decodable to its registry outcome.
    for (const entry of ERROR_REGISTRY) {
      const r = respond(
        new HttpException({ code: entry.code, message: 'safe' }, entry.status),
      );
      const decoded = asAnswer(r);
      expect(decoded.kind).toBe('registered');
      expect(decoded.client_transition).toBe(entry.client_transition);
      expect(r.body.error.correlation_id).toEqual(expect.any(String));
    }
    // Non-enumeration: an out-of-scope id and a missing id are identical.
    const helper = fixture();
    const outOfScope = await helper
      .readStatus(
        { tenantId: TENANT_A, organizationId: SCHOOL_A1, userId: FORBIDDEN },
        INTENT,
      )
      .catch((e: unknown) => respond(e));
    const otherTenant = await helper
      .readStatus(
        { tenantId: TENANT_B, organizationId: SCHOOL_A1, userId: TEACHER },
        INTENT,
      )
      .catch((e: unknown) => respond(e));
    const missing = await helper
      .readStatus(
        { tenantId: TENANT_A, organizationId: SCHOOL_A1, userId: TEACHER },
        '12121212-1212-4121-8121-121212121212',
      )
      .catch((e: unknown) => respond(e));
    for (const r of [outOfScope, otherTenant, missing]) {
      expect(r).toMatchObject({ status: 404 });
    }
    const strip = (r: unknown) => {
      const e = { ...(r as { body: Body }).body.error };
      // request_id echoes the per-request correlation id; both differ per call.
      expect(e.request_id).toBe(e.correlation_id);
      delete e.correlation_id;
      delete e.request_id;
      return e;
    };
    expect(strip(outOfScope)).toEqual(strip(missing));
    expect(strip(otherTenant)).toEqual(strip(missing));
  });

  it('acceptance: BP-BLUEPRINT-0364-R01-AC-001: Unauthorized, revoked, disabled, unsupported-version and provider-degraded responses render', () => {
    const codes = [
      ErrorCode.AUTH_SESSION_EXPIRED,
      ErrorCode.AUTH_ACCESS_REVOKED,
      ErrorCode.RELEASE_OPERATION_DISABLED,
      ErrorCode.APP_VERSION_UNSUPPORTED,
      ErrorCode.PROVIDER_SERVICE_DEGRADED,
    ];
    const states = codes.map((code) =>
      sideStateFor(asAnswer(respond(new DomainException(code, 'safe')))),
    );
    expect(new Set(states).size).toBe(5);
    const actions = states.map((s) => SIDE_STATE_SCREENS[s!].primary_action);
    expect(new Set(actions).size).toBe(5);
  });

  it('acceptance: BP-BLUEPRINT-0371-R01-AC-001: Validation and pre-auth errors retain entered work without revealing account existence', () => {
    const r = respond(
      new BadRequestException({
        message: 'Validation failed',
        errors: [
          {
            field: 'status',
            constraints: { isIn: 'status must be one of present, absent' },
          },
        ],
      }),
    );
    expect(r.body.error.client_transition).toBe('show_field_errors');
    expect(r.body.error.details).toEqual({ fields: ['status'] });
    expect(preAuthFailureMessageKey(true)).toBe(
      preAuthFailureMessageKey(false),
    );
  });

  it('acceptance: BP-BLUEPRINT-0388-AC-001: Trigger an internal exception containing a provider token and private record identifier', () => {
    const token = ['sk', 'live', 'Q1w2E3r4T5y6U7i8'].join('_');
    const r = respond(new Error(`gateway rejected ${token} for ${INTENT}`));
    expect(r.status).toBe(500);
    expect(r.raw).not.toContain(token);
    expect(r.raw).not.toContain(INTENT);
    expect(r.raw).not.toMatch(/stack|prisma/i);
    expect(r.body.error.code).toEqual(expect.any(String));
    expect(r.body.error.correlation_id).toEqual(expect.any(String));
  });

  it('acceptance: BP-BLUEPRINT-0389-AC-001: Trigger validation, authentication, forbidden/non-disclosing lookup, conflict', async () => {
    (NATIVE_OFFLINE_ADMITTED_OPERATIONS as Set<string>).add(
      'attendance.commit',
    );
    const helper = fixture();
    const conflict = await helper
      .registerIntent(
        { tenantId: TENANT_A, organizationId: SCHOOL_A1, userId: TEACHER },
        {
          intent_id: INTENT,
          catalogue_operation_id: 'attendance.commit',
          organization_id: SCHOOL_A1,
          request_digest: 'b'.repeat(64),
        },
      )
      .catch((e: unknown) => e);
    expect(conflict).toBeInstanceOf(ConflictException);
    const cases = [
      respond(
        new BadRequestException({ message: 'Validation failed', errors: [] }),
      ),
      respond(new DomainException(ErrorCode.AUTH_SESSION_EXPIRED, 'x')),
      respond(new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'x')),
      respond(new DomainException(ErrorCode.SYNC_CONFLICT, 'x')),
      respond(new DomainException(ErrorCode.SYNC_QUEUE_FULL, 'x')),
      respond(new DomainException(ErrorCode.PROVIDER_SERVICE_DEGRADED, 'x')),
    ];
    const pairs = cases.map((r) => `${r.status}:${String(r.body.error.code)}`);
    expect(pairs).toEqual([
      '400:VALIDATION.FAILED',
      '401:AUTH.SESSION.EXPIRED',
      '404:RESOURCE.NOT_FOUND',
      '409:SYNC.CONFLICT',
      '429:SYNC.QUEUE_FULL',
      '503:PROVIDER.SERVICE.DEGRADED',
    ]);
    expect(new Set(cases.map((r) => r.body.error.code)).size).toBe(
      cases.length,
    );
  });
});
