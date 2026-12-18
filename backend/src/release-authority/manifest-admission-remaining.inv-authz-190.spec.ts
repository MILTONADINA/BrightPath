/**
 * INV-AUTHZ-190 before/after matrix for the remaining admission checks that
 * read the staging admission list or a static admitted set (route guards AND
 * handler/service checks): employment, backup, invitation reissue and accept,
 * recovery assist, contact change (route and service), account rows,
 * learner-relationship purposes and the guardian-invitation re-checks.
 *
 * For each converted check, under NODE_ENV=production:
 * A. no ADR-007 decision on the request -> refused with exactly the response
 *    the legacy term gives today (the empty staging list / static set), and
 *    the admission term never named the row (nothing became reachable);
 * B. the decision names a DIFFERENT route -> refused the same way;
 * C. the decision names this request's own route -> the admission term names
 *    the row, and the register-cell term itself (called through, not
 *    replaced) refuses it: no list vetoes, and the deny-only cell term stays.
 *    A late-resolved purpose gate names only the rows its own compiled route
 *    declares (IDENTITY_ROUTE_ROWS); a purpose-multiplexed route declares
 *    none and is refused with no row named (deny by default).
 *
 * Every service case is bound to the compiled route whose handler calls it
 * (controller class + handler name), never to a typed-in path.
 */
import { HttpException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  compiledRoutesOf,
  loadAppModule,
  routeContext,
  routeGuards,
  type CompiledRoute,
} from '../common/testing/app-module-routes.spec-helper';
import * as identityGate from '../identity/identity-requirement-gate';
import * as relationshipAccess from '../identity/learner-relationships-access.helper';
import * as employmentCells from '../common/capabilities/employment-relationships-applicability';
import * as backupCells from '../backup/backup-applicability';
import { IdentityAccountService } from '../identity/identity-account.service';
import { IdentityContactChangeService } from '../identity/identity-contact-change.service';
import { invitationAcceptSession } from '../identity/identity-invitation-issuer-context.helper';
import { RelationshipReleaseGate } from '../identity/learner-relationships-release.guard';
import {
  authorizeGuardianInvitationIssue,
  guardianInvitationAdmitted,
} from '../identity/identity-guardian-invitation-gate.helper';
import { RELATIONSHIP_PURPOSES } from '../identity/learner-relationship.rules';
import {
  IDENTITY_ROUTE_ROWS,
  requestNamedRequirements,
} from '../identity/identity-route-admission.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RELEASE_ADMISSION_SET } from './release-admission-set.provider';
import { isPurposeMultiplexedRoute } from './purpose-operation-admission.helper';
import { RELEASE_AUTHORITY_ADMISSION } from './release-authority-gate.helper';
import { EMPTY_RELEASE_ADMISSION } from './staging-boot-policy.loader';

jest.setTimeout(120_000);

/** The converted route-level gates (class names), each must guard >= 1 route. */
const CONVERTED_ROUTE_GATES = [
  'InvitationReissueGate',
  'RecoveryAssistGate',
  'ContactChangeGate',
  'ContactChangeOperatorGate',
  'EmploymentAdmissionGuard',
  'BackupProfileGuard',
];

const UNUSED = new Proxy(
  {},
  {
    get(_target, property) {
      if (property === 'then') return undefined;
      throw new Error(`INV-AUTHZ-190 sentinel: dependency.${String(property)}`);
    },
  },
);

type Decision = 'none' | 'other' | 'own';
type Outcome = { refused: string | null; named: boolean };

/** Set by the call-through cell spies: the admission term named the row. */
let named = false;

function decide<T extends object>(req: T, binding: string, d: Decision): T {
  if (d === 'none') return req;
  return Object.assign(req, {
    [RELEASE_AUTHORITY_ADMISSION]: {
      target_key: 'inv-authz-190-remaining',
      manifest_digest: null,
      generation: 1n,
      operation_id:
        d === 'own' ? `backend:${binding}` : 'backend:GET /api/v1/health',
      stream_bound: null,
    },
  });
}

/** The principal-bindings route: the decision a routeless entry point is offered. */
const ROUTELESS_DECISION = 'POST /api/v1/identity/principal-bindings';

function requestFor(binding: string | null, d: Decision): RoleScopedRequest {
  const [method, path] = (binding ?? 'POST').split(' ');
  const req: Partial<RoleScopedRequest> = {
    method,
    route: path === undefined ? undefined : { path },
    user: { sub: 'subject-1', tenant_id: 'tenant-1' },
    authorizedRoles: [],
    organizationScope: { tenantWide: true, organizationIds: [] },
    headers: {},
    body: {},
    params: {},
  };
  return decide(req, binding ?? ROUTELESS_DECISION, d) as RoleScopedRequest;
}

function code(error: unknown): string {
  if (error instanceof HttpException) {
    const body = error.getResponse();
    if (typeof body === 'object' && body !== null && 'code' in body)
      return `${error.getStatus()}:${String((body as { code: unknown }).code)}`;
    return `${error.getStatus()}:`;
  }
  if (error instanceof Error && error.message.includes('sentinel'))
    return 'REACHED_DEPENDENCY';
  return 'OTHER';
}

async function outcome(run: () => unknown): Promise<Outcome> {
  named = false;
  try {
    await run();
    return { refused: null, named };
  } catch (error) {
    return { refused: code(error), named };
  }
}

function construct(guard: unknown): {
  canActivate(c: ExecutionContext): unknown;
} {
  const types = (Reflect.getMetadata('design:paramtypes', guard as object) ??
    []) as unknown[];
  const declared = (Reflect.getMetadata('self:paramtypes', guard as object) ??
    []) as { index: number; param: unknown }[];
  const args = types.map((type, index) => {
    const token = declared.find((d) => d.index === index)?.param ?? type;
    if (token === Reflector) return new Reflector();
    if (token === RELEASE_ADMISSION_SET) return EMPTY_RELEASE_ADMISSION;
    return UNUSED;
  });
  return new (
    guard as new (...a: unknown[]) => {
      canActivate(c: ExecutionContext): unknown;
    }
  )(...args);
}

const name = (g: unknown) =>
  typeof g === 'function' ? g.name : (g as object).constructor.name;

interface Case {
  id: string;
  run: (d: Decision) => unknown;
  /** Under its own route's decision the admission term names a row. */
  namedUnderOwn: boolean;
}

function routeCases(routes: CompiledRoute[]): Case[] {
  const out: Case[] = [];
  for (const route of routes)
    for (const guard of routeGuards(route)) {
      if (!CONVERTED_ROUTE_GATES.includes(name(guard))) continue;
      out.push({
        id: `${name(guard)} ${route.binding}`,
        // INV-AUTHZ-355: a purpose-multiplexed route is never named as a whole.
        namedUnderOwn: !isPurposeMultiplexedRoute(`backend:${route.binding}`),
        run: (d) => {
          const req = {
            method: route.binding.split(' ')[0],
            headers: {},
            params: {},
            body: {},
          };
          return construct(guard).canActivate(
            routeContext(route, decide(req, route.binding, d)),
          );
        },
      });
    }
  return out;
}

/** A service check and the handler that calls it (null: no route reaches it). */
type ServiceEntry = [
  key: string,
  via: [controller: string, handler: string] | null,
  run: (q: RoleScopedRequest) => unknown,
];

const id = '00000000-0000-4000-8000-000000000001';

function serviceEntries(): ServiceEntry[] {
  const account = new IdentityAccountService(
    UNUSED as never,
    EMPTY_RELEASE_ADMISSION,
  );
  const contact = new IdentityContactChangeService(
    UNUSED as never,
    UNUSED as never,
    EMPTY_RELEASE_ADMISSION,
  );
  const gate = new RelationshipReleaseGate(EMPTY_RELEASE_ADMISSION);
  const disabledWhen = (refused: boolean) => {
    if (refused) throw identityGate.operationDisabled();
  };
  const purposes = RELATIONSHIP_PURPOSES.map((p): ServiceEntry => [
    `relationships.purpose:${p}`,
    ['LearnerRelationshipsController', 'establish'],
    (q) => gate.purpose(p, q),
  ]);
  return [
    [
      'accept',
      ['IdentityInvitationsController', 'accept'],
      (q) => invitationAcceptSession(q, EMPTY_RELEASE_ADMISSION),
    ],
    [
      'account.bind',
      ['IdentityAccountController', 'bind'],
      (q) => account.bind(q, {} as never),
    ],
    [
      'account.changeContact',
      null,
      (q) => account.changeContact(q, {} as never),
    ],
    [
      'account.authorityTransition',
      ['IdentityAccountController', 'authorityTransition'],
      (q) => account.authorityTransition(q, id, {} as never),
    ],
    [
      'account.transitionStatus',
      ['IdentityAccountController', 'transitionStatus'],
      (q) => account.transitionStatus(q, id, {} as never),
    ],
    [
      'account.listContexts',
      ['IdentityAccountController', 'listContexts'],
      (q) => account.listContexts(q, {}),
    ],
    [
      'account.selectContext',
      ['IdentityAccountController', 'selectContext'],
      (q) => account.selectContext(q, {} as never),
    ],
    [
      'contact.start',
      ['IdentityContactChangeController', 'start'],
      (q) => contact.start(q, {} as never),
    ],
    [
      'contact.current',
      ['IdentityContactChangeController', 'current'],
      (q) => contact.current(q),
    ],
    [
      'contact.proveOld',
      ['IdentityContactChangeController', 'proveOld'],
      (q) => contact.proveOld(q, id, {} as never),
    ],
    [
      'contact.proveNew',
      ['IdentityContactChangeController', 'proveNew'],
      (q) => contact.proveNew(q, id, {} as never),
    ],
    [
      'contact.cancel',
      ['IdentityContactChangeController', 'cancel'],
      (q) => contact.cancel(q, id),
    ],
    [
      'contact.recordOperatorEvidence',
      ['IdentityContactChangeOperatorController', 'recordEvidence'],
      (q) => contact.recordOperatorEvidence(q, id, {} as never),
    ],
    [
      'contact.confirmOperatorEvidence',
      ['IdentityContactChangeOperatorController', 'confirmEvidence'],
      (q) => contact.confirmOperatorEvidence(q, id),
    ],
    [
      'relationships.any',
      ['LearnerRelationshipsController', 'list'],
      (q) => gate.any(q),
    ],
    [
      'guardian.issue',
      ['IdentityInvitationsController', 'issue'],
      (q) => authorizeGuardianInvitationIssue(gate, [], q),
    ],
    [
      'guardian.accept',
      ['IdentityInvitationsController', 'accept'],
      (q) => disabledWhen(!guardianInvitationAdmitted(gate, q)),
    ],
    [
      'relationships.admittedPurposes',
      ['LearnerRelationshipsSelfController', 'myLearners'],
      (q) => disabledWhen(gate.admittedPurposes(q).length === 0),
    ],
    [
      'relationships.obligations',
      ['LearnerRelationshipsSelfController', 'myObligations'],
      (q) => gate.purpose('payer', q),
    ],
    ...purposes,
  ];
}

/** The compiled route binding whose handler is `via` (throws when absent). */
function bindingOf(routes: CompiledRoute[], via: [string, string]): string {
  const hit = routes.filter(
    (r) => r.controller.name === via[0] && r.handler.name === via[1],
  );
  if (hit.length !== 1)
    throw new Error(`no single compiled route for ${via.join('.')}`);
  return hit[0].binding;
}

/** Service cases that name no row under their own route's decision. */
const ROWLESS_UNDER_OWN = new Set([
  'account.changeContact',
  'relationships.any',
  'guardian.issue',
  'guardian.accept',
  'relationships.admittedPurposes',
  ...RELATIONSHIP_PURPOSES.map((p) => `relationships.purpose:${p}`),
]);

function serviceCases(routes: CompiledRoute[]): Case[] {
  return serviceEntries().map(([key, via, run]) => {
    const binding = via === null ? null : bindingOf(routes, via);
    return {
      id: `service ${key}`,
      run: (d: Decision) => run(requestFor(binding, d)),
      // INV-AUTHZ-355: a purpose-multiplexed route is never named as a whole.
      namedUnderOwn:
        !ROWLESS_UNDER_OWN.has(key) &&
        !(binding !== null && isPurposeMultiplexedRoute(`backend:${binding}`)),
    };
  });
}

describe('INV-AUTHZ-190 remaining admission checks: production reachability unchanged', () => {
  const saved = process.env;
  let cases: Case[];
  let routes: CompiledRoute[];

  beforeAll(() => {
    routes = compiledRoutesOf(loadAppModule({ fullSurface: true }));
    cases = [...routeCases(routes), ...serviceCases(routes)];
  });

  beforeEach(() => {
    process.env = { ...saved, NODE_ENV: 'production' };
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    const assertCells = identityGate.assertRequirementAdmitted;
    jest
      .spyOn(identityGate, 'assertRequirementAdmitted')
      .mockImplementation((rid, admitted, overrides) => {
        if (admitted?.has(rid)) named = true;
        assertCells(rid, admitted, overrides);
      });
    const isAdmitted = identityGate.isRequirementAdmitted;
    jest
      .spyOn(identityGate, 'isRequirementAdmitted')
      .mockImplementation((rid, admitted, overrides) => {
        if (admitted?.has(rid)) named = true;
        return isAdmitted(rid, admitted, overrides);
      });
    const purpose = relationshipAccess.assertRelationshipPurposeAdmitted;
    jest
      .spyOn(relationshipAccess, 'assertRelationshipPurposeAdmitted')
      .mockImplementation((p, admitted, overrides) => {
        if (admitted && admitted.size > 0) named = true;
        purpose(p, admitted, overrides);
      });
    const blocked = employmentCells.activationBlocked;
    jest
      .spyOn(employmentCells, 'activationBlocked')
      .mockImplementation((op) => {
        named = true;
        return blocked(op);
      });
    const backup = backupCells.backupRowActivatable;
    jest.spyOn(backupCells, 'backupRowActivatable').mockImplementation((op) => {
      named = true;
      return backup(op);
    });
  });
  afterEach(() => {
    process.env = saved;
    jest.restoreAllMocks();
  });

  /** The response each check gives today: the legacy term over the empty list. */
  async function before(c: Case): Promise<Outcome> {
    process.env = { ...saved, NODE_ENV: 'test' };
    try {
      return await outcome(() => c.run('none'));
    } finally {
      process.env = { ...saved, NODE_ENV: 'production' };
      delete process.env.VERCEL;
      delete process.env.VERCEL_ENV;
    }
  }

  it('covers every converted route gate on a compiled route, and every service check', () => {
    const gates = new Set(cases.map((c) => c.id.split(' ')[0]));
    for (const gate of CONVERTED_ROUTE_GATES) expect(gates).toContain(gate);
    expect(cases.filter((c) => c.id.startsWith('service ')).length).toBe(
      19 + RELATIONSHIP_PURPOSES.length,
    );
  });

  it('binds every routed service case to a compiled route; changeContact alone has none', () => {
    const routeless = serviceEntries().filter(([, via]) => via === null);
    expect(routeless.map(([key]) => key)).toEqual(['account.changeContact']);
    for (const [, via] of serviceEntries())
      if (via !== null)
        expect(bindingOf(routes, via)).toMatch(/^[A-Z]+ \/api\/v1\//);
    expect(routes.some((r) => r.handler.name === 'changeContact')).toBe(false);
  });

  it('a decision names only the rows its own route declares, never every identity row', () => {
    const bindings = new Set(routes.map((r) => `backend:${r.binding}`));
    for (const key of Object.keys(IDENTITY_ROUTE_ROWS))
      expect(bindings).toContain(key);
    const namedFor = (binding: string) =>
      [
        ...requestNamedRequirements(
          EMPTY_RELEASE_ADMISSION,
          requestFor(binding, 'own'),
        ),
      ].sort();
    const identityBindings = routes
      .map((r) => r.binding)
      .filter((b) =>
        /\/(identity|relationships|learners\/:learnerId\/relationships)/.test(
          b,
        ),
      );
    expect(identityBindings.length).toBeGreaterThan(10);
    for (const binding of identityBindings)
      expect(namedFor(binding)).toEqual(
        [...(IDENTITY_ROUTE_ROWS[`backend:${binding}`] ?? [])].sort(),
      );
    expect(namedFor('GET /api/v1/relationships/me/obligations')).toEqual([
      'BP-PAYER-LINK-001',
    ]);
    expect(namedFor('POST /api/v1/relationships')).toEqual([]);
    expect(namedFor('POST /api/v1/identity/invitations')).toEqual([]);
  });

  it('A/B. no decision, or a decision for another route: refused exactly as before, row never named', async () => {
    const diffs: string[] = [];
    for (const c of cases) {
      const was = await before(c);
      for (const d of ['none', 'other'] as const) {
        const now = await outcome(() => c.run(d));
        if (
          was.refused === null ||
          now.refused !== was.refused ||
          now.named ||
          now.refused === 'REACHED_DEPENDENCY'
        )
          diffs.push(
            `${c.id} [${d}] before=${JSON.stringify(was)} after=${JSON.stringify(now)}`,
          );
      }
    }
    expect(diffs).toEqual([]);
  });

  it('C. a decision for the own route names the row (only a row that route declares); the deny-only register-cell term still refuses', async () => {
    const diffs: string[] = [];
    for (const c of cases) {
      const now = await outcome(() => c.run('own'));
      if (
        now.named !== c.namedUnderOwn ||
        now.refused === null ||
        now.refused === 'REACHED_DEPENDENCY'
      )
        diffs.push(`${c.id} ${JSON.stringify(now)}`);
    }
    expect(diffs).toEqual([]);
  });
});
