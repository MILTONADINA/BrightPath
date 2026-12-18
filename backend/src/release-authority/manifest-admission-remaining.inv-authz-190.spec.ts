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
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RELEASE_ADMISSION_SET } from './release-admission-set.provider';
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

function decide(req: Record<string, unknown>, binding: string, d: Decision) {
  if (d === 'none') return req;
  req[RELEASE_AUTHORITY_ADMISSION] = {
    target_key: 'inv-authz-190-remaining',
    manifest_digest: null,
    generation: 1n,
    operation_id:
      d === 'own' ? `backend:${binding}` : 'backend:GET /api/v1/health',
    stream_bound: null,
  };
  return req;
}

function requestFor(binding: string, d: Decision): RoleScopedRequest {
  const [method, path] = binding.split(' ');
  return decide(
    {
      method,
      route: { path },
      user: { sub: 'subject-1', tenant_id: 'tenant-1' },
      authorizedRoles: [],
      organizationScope: { tenantWide: true, organizationIds: [] },
      headers: {},
      body: {},
      params: {},
    },
    binding,
    d,
  ) as unknown as RoleScopedRequest;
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
}

function routeCases(routes: CompiledRoute[]): Case[] {
  const out: Case[] = [];
  for (const route of routes)
    for (const guard of routeGuards(route)) {
      if (!CONVERTED_ROUTE_GATES.includes(name(guard))) continue;
      out.push({
        id: `${name(guard)} ${route.binding}`,
        run: (d) =>
          construct(guard).canActivate(
            routeContext(route, decide({ method: route.binding.split(' ')[0], headers: {}, params: {}, body: {} }, route.binding, d)), // prettier-ignore
          ),
      });
    }
  return out;
}

function serviceCases(): Case[] {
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
  const r = (binding: string) => (d: Decision) => requestFor(binding, d);
  const id = '00000000-0000-4000-8000-000000000001';
  const cases: Array<[string, string, (q: RoleScopedRequest) => unknown]> = [
    ['accept', 'POST /api/v1/identity/invitations/accept', (q) => invitationAcceptSession(q, EMPTY_RELEASE_ADMISSION)], // prettier-ignore
    ['account.bind', 'POST /api/v1/identity/principal-bindings', (q) => account.bind(q, {} as never)], // prettier-ignore
    ['account.changeContact', 'POST /api/v1/identity/principal-bindings', (q) => account.changeContact(q, {} as never)], // prettier-ignore
    ['account.authorityTransition', `POST /api/v1/identity/learners/:id/authority-transition`, (q) => account.authorityTransition(q, id, {} as never)], // prettier-ignore
    ['account.transitionStatus', 'POST /api/v1/identity/accounts/:id/status', (q) => account.transitionStatus(q, id, {} as never)], // prettier-ignore
    ['account.listContexts', 'GET /api/v1/identity/contexts', (q) => account.listContexts(q, {})], // prettier-ignore
    ['account.selectContext', 'POST /api/v1/identity/contexts/select', (q) => account.selectContext(q, {} as never)], // prettier-ignore
    ['contact.start', 'POST /api/v1/identity/contact-changes', (q) => contact.start(q, {} as never)], // prettier-ignore
    ['contact.current', 'GET /api/v1/identity/contact-changes/current', (q) => contact.current(q)], // prettier-ignore
    ['contact.proveOld', 'POST /api/v1/identity/contact-changes/:id/prove-old', (q) => contact.proveOld(q, id, {} as never)], // prettier-ignore
    ['contact.proveNew', 'POST /api/v1/identity/contact-changes/:id/prove-new', (q) => contact.proveNew(q, id, {} as never)], // prettier-ignore
    ['contact.cancel', 'POST /api/v1/identity/contact-changes/:id/cancel', (q) => contact.cancel(q, id)], // prettier-ignore
    ['contact.recordOperatorEvidence', 'POST /api/v1/identity/contact-changes/:id/operator-evidence', (q) => contact.recordOperatorEvidence(q, id, {} as never)], // prettier-ignore
    ['contact.confirmOperatorEvidence', 'POST /api/v1/identity/contact-changes/:id/operator-evidence/confirm', (q) => contact.confirmOperatorEvidence(q, id)], // prettier-ignore
    ['relationships.any', 'GET /api/v1/learners/:learnerId/relationships', (q) => gate.any(q)], // prettier-ignore
    ['guardian.issue', 'POST /api/v1/identity/invitations', (q) => authorizeGuardianInvitationIssue(gate, [], q)], // prettier-ignore
    ['guardian.accept', 'POST /api/v1/identity/invitations/accept', (q) => { if (!guardianInvitationAdmitted(gate, q)) throw identityGate.operationDisabled(); }], // prettier-ignore
    ['relationships.admittedPurposes', 'GET /api/v1/relationships/me/learners', (q) => { if (gate.admittedPurposes(q).length === 0) throw identityGate.operationDisabled(); }], // prettier-ignore
    ...RELATIONSHIP_PURPOSES.map((p): [string, string, (q: RoleScopedRequest) => unknown] => [`relationships.purpose:${p}`, 'POST /api/v1/relationships', (q) => gate.purpose(p, q)]), // prettier-ignore
  ];
  return cases.map(([key, binding, run]) => ({
    id: `service ${key}`,
    run: (d: Decision) => run(r(binding)(d)),
  }));
}

describe('INV-AUTHZ-190 remaining admission checks: production reachability unchanged', () => {
  const saved = process.env;
  let cases: Case[];

  beforeAll(() => {
    const routes = compiledRoutesOf(loadAppModule({ fullSurface: true }));
    cases = [...routeCases(routes), ...serviceCases()];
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
      18 + RELATIONSHIP_PURPOSES.length,
    );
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
          diffs.push(`${c.id} [${d}] before=${JSON.stringify(was)} after=${JSON.stringify(now)}`); // prettier-ignore
      }
    }
    expect(diffs).toEqual([]);
  });

  it('C. a decision for the own route names the row; the deny-only register-cell term still refuses', async () => {
    const diffs: string[] = [];
    for (const c of cases) {
      const now = await outcome(() => c.run('own'));
      if (!now.named || now.refused === null || now.refused === 'REACHED_DEPENDENCY')
        diffs.push(`${c.id} ${JSON.stringify(now)}`); // prettier-ignore
    }
    expect(diffs).toEqual([]);
  });
});
