import 'reflect-metadata';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Logger, RequestMethod, type Type } from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestRequest } from './university-test-context.spec-helper';

/**
 * Feature 77 FR-022 / FR-024 with feature 05 FR-016 (follow-up V2-6): a census
 * of EVERY route of every `university-research-*.controller.ts`. Each route is
 * called with an impersonated request (the strategy then sets `sub` to the
 * impersonated user) and with collaborators that record any call.
 *
 *  - REFUSING: the rank 1 and rank 2 routes of verification 2's sweep plus the
 *    grant and draft-capability routes. Each MUST answer
 *    AUTH.IMPERSONATION.DENIED before any service call, and a non-impersonated
 *    request MUST still reach the service.
 *  - RANK_3_OPEN: the verifier's rank 3 routes (role + scope / relationship),
 *    outside this decision and recorded as an open question. The list can only
 *    shrink: an entry that refuses, or that no longer exists, fails.
 *  - Any other route (a new one) fails until it refuses or is classified.
 *
 * Refusals are logged as a reason counter only: no user, actor, session,
 * tenant, school or project identifier.
 */
// The policy routes also read the acting school (request snapshot) after the
// impersonation refusal; this census does not model it. Proven in
// research-policy-faults.J020.spec.ts.
jest.mock('./examination-policies/policy-live-authority.helper', () => ({
  ...jest.requireActual<object>(
    './examination-policies/policy-live-authority.helper',
  ),
  assertActingPolicySchool: () => Promise.resolve(),
}));

const DIR = __dirname;
const PROJECT = '11111111-1111-4111-8111-111111111111';
const SECRET_IDS = [
  'user-target',
  'support-agent',
  'imp-session-1',
  'tenant-1',
  'org-a',
  PROJECT,
];

const REFUSING = [
  // rank 1
  'POST :id/ethics-approvals',
  'POST :id/ethics-approvals/:approvalId/revoke',
  'POST :id/results',
  'POST :id/examiners',
  'POST :id/defences',
  'POST :id/examiners/:aid/receipts',
  'POST :id/supervisors',
  // FR-032: the student's own thesis read and submit
  'GET own/projects',
  'POST :id/submissions',
  // rank 2
  'GET :id/examiners/:aid/review-state',
  'GET :id/supervision-capacity',
  'POST :id/publications',
  // already refusing before this change (FR-024 grant routes, V2-2)
  'POST :id/grants',
  'POST :id/grants/:grantId/revoke',
  'GET :id/participant-data/access',
  'GET :id/drafts/:draftId/capability',
  // FR-029..FR-031: governed policy and decision routes.
  'POST :family/drafts',
  'POST :family/publications',
  'POST :family/withdrawals',
  'GET programmes',
  'GET :family/drafts',
  'GET :family/current',
  'GET :family/versions/:id',
  'POST appointments',
  'POST endings',
  'POST capability-issues',
  'POST capability-revocations',
  'GET current',
  'GET versions/:id',
  // FR-035: the decision screen's lists.
  'GET /',
  'GET choices',
  // feature 77 FR-033 / FR-034 supervisor records
  'GET supervisor-choices',
  'POST staff/:staffId/qualifications/:qualificationId/approve',
  'GET supervisor-projects',
  'GET supervisor-projects/:id/assignments',
  'POST supervisor-projects/:id/assignments',
  'POST supervisor-projects/:id/assignments/:assignmentId/end',
  'POST staff/:staffId/qualifications',
  'POST staff/:staffId/qualifications/:qualificationId/end',
  'GET staff/:staffId/qualifications',
  'POST staff/:staffId/conflicts',
  'GET staff/:staffId/conflicts',
].sort();

const RANK_3_OPEN = [
  'GET :id',
  'GET :id/authority-status',
  'GET :id/capstone',
  'GET :id/deadline-state',
  'GET :id/proposal-versions',
  'GET :id/proposal-versions/:version',
  'GET :id/reviews/:reviewId/corrections',
  'GET :id/reviews/:reviewId/feedback',
  'GET supervision/assigned',
  'POST :id/calendar-intervals',
  'POST :id/corrections',
  'POST :id/decisions',
  'POST :id/drafts',
  'POST :id/drafts/:draftId/scan',
  'POST :id/progress',
  'POST :id/proposal-versions',
  'POST :id/reminders',
  'POST :id/reviews',
  'POST :id/reviews/:reviewId/corrections',
  'POST progress-rules',
  'POST reminder-consents',
  'POST reminder-rules',
  'POST school-time-policies',
].sort();

type Handler = (...args: unknown[]) => unknown;
interface Route {
  readonly key: string;
  readonly ctor: Type<object>;
  readonly name: string;
}

function researchControllers(): Type<object>[] {
  const files = readdirSync(DIR).filter((f) =>
    /^university-research-.*\.controller\.ts$/.test(f),
  );
  return files.flatMap((file) =>
    Object.values(
      jest.requireActual<Record<string, unknown>>(join(DIR, file)),
    ).filter(
      (value): value is Type<object> =>
        typeof value === 'function' &&
        Reflect.getMetadata(PATH_METADATA, value) !== undefined,
    ),
  );
}

function routesOf(ctor: Type<object>): Route[] {
  const proto = ctor.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(proto).flatMap((name) => {
    const fn = proto[name];
    if (typeof fn !== 'function') return [];
    const method = Reflect.getMetadata(METHOD_METADATA, fn) as
      RequestMethod | undefined;
    const path = Reflect.getMetadata(PATH_METADATA, fn) as string | undefined;
    if (method === undefined || path === undefined) return [];
    return [{ key: `${RequestMethod[method]} ${path}`, ctor, name }];
  });
}

/** Calls the handler; returns whether it refused and which collaborators ran. */
async function invoke(route: Route, req: unknown) {
  const calls: string[] = [];
  const collaborator = new Proxy(
    {},
    {
      get: (_t, prop) => () => {
        calls.push(String(prop));
        return Promise.resolve({});
      },
    },
  );
  const deps = (Reflect.getMetadata('design:paramtypes', route.ctor) ??
    []) as unknown[];
  const instance = new route.ctor(
    ...Array.from({ length: Math.max(deps.length, 1) }, () => collaborator),
  );
  const slots = (Reflect.getMetadata(
    ROUTE_ARGS_METADATA,
    route.ctor,
    route.name,
  ) ?? {}) as Record<string, unknown>;
  const keys = Object.keys(slots);
  const width = Math.max(0, ...keys.map((k) => Number(k.split(':')[1])));
  // RouteParamtypes: REQUEST = 0, PARAM = 5; body/query get a neutral object.
  const args: unknown[] = Array.from({ length: width + 1 }, () => ({}));
  for (const k of keys) {
    const [type, index] = k.split(':').map(Number);
    if (type === 0) args[index] = req;
    if (type === 5) args[index] = PROJECT;
  }
  const fn = (instance as Record<string, Handler>)[route.name];
  const error = await Promise.resolve()
    .then(() => fn.apply(instance, args))
    .then(
      () => null,
      (e: unknown) => e,
    );
  const refused =
    error instanceof DomainException &&
    error.code === ErrorCode.AUTH_IMPERSONATION_DENIED;
  return { refused, calls, error };
}

function impersonated() {
  const req = universityTestRequest(
    'tenant-1',
    'user-target',
    'admin',
    'org-a',
  );
  req.user = {
    ...req.user,
    sub: 'user-target',
    actorSub: 'support-agent',
    impersonationSessionId: 'imp-session-1',
  };
  return req;
}

const ROUTES = researchControllers().flatMap(routesOf);
const byKey = new Map(ROUTES.map((r) => [r.key, r]));

describe('FR-022 / FR-024 research route impersonation census (V2-6)', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  it('discovers every research controller route exactly once', () => {
    expect(researchControllers().length).toBeGreaterThanOrEqual(21);
    expect(byKey.size).toBe(ROUTES.length);
    expect([...byKey.keys()].sort()).toEqual(
      [...REFUSING, ...RANK_3_OPEN].sort(),
    );
  });

  it.each(REFUSING)(
    '%s refuses an impersonated request before any service call, logged without identifiers',
    async (key) => {
      const route = byKey.get(key);
      expect(route).toBeDefined();
      const result = await invoke(route as Route, impersonated());
      expect(result.refused).toBe(true);
      expect(result.calls).toEqual([]);
      expect(warn).toHaveBeenCalledTimes(1);
      const line = JSON.stringify(warn.mock.calls);
      expect(line).toMatch(/_denied_total\{reason=impersonated\}/);
      for (const id of SECRET_IDS) expect(line).not.toContain(id);
    },
  );

  it.each(REFUSING)(
    '%s still reaches its service for a non-impersonated request',
    async (key) => {
      const route = byKey.get(key) as Route;
      const result = await invoke(
        route,
        universityTestRequest('tenant-1', 'user-1', 'admin', 'org-a'),
      );
      expect(result.refused).toBe(false);
      expect(result.calls.length).toBeGreaterThan(0);
    },
  );

  it.each(RANK_3_OPEN)(
    '%s is open rank 3 debt: it does not refuse yet (fix it, then move it to REFUSING)',
    async (key) => {
      const route = byKey.get(key);
      expect(route).toBeDefined();
      const result = await invoke(route as Route, impersonated());
      expect(result.refused).toBe(false);
    },
  );
});
