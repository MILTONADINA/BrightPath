/**
 * INV-AUTHZ-355 (CTO ruling Q1): the manifest admits catalogue operations and
 * an operation is one purpose. A purpose-multiplexed route resolves its
 * operation from the purpose and is admitted per purpose, never as a whole.
 *
 * 1. Soundness: each listed purpose names a catalogue operation bound to that
 *    exact route, whose requirement is the listed row and is in list A.
 * 2. Completeness: a catalogue operation bound to a multiplexed route whose
 *    row is in list A is listed for some purpose; a purpose whose row is not
 *    in list A is not listed (invitation and relationship purposes).
 * 3. Every listed route is a compiled route of the application.
 * 4. Behaviour (NODE_ENV=production): the route term never admits a listed
 *    route; InvitationIssueGate names BP-INVITATION-ISSUE-001 only for the
 *    staff purpose under its own route's decision, and refuses guardian, an
 *    unknown or non-string purpose, and another route's decision. In
 *    development/test the staging list is unchanged and the request unread.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ExecutionContext } from '@nestjs/common';
import {
  compiledRoutesOf,
  loadAppModule,
} from '../common/testing/app-module-routes.spec-helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import * as identityGate from '../identity/identity-requirement-gate';
import { InvitationIssueGate } from '../identity/identity-invitation-gates.guard';
import { INVITATION_PURPOSES } from '../identity/dto/identity-invitation.dto';
import {
  PURPOSE_REQUIREMENT,
  RELATIONSHIP_PURPOSES,
} from '../identity/learner-relationship.rules';
import { executionOperationId } from './release-authority-execution-registry.helper';
import { RELEASE_AUTHORITY_ADMISSION } from './release-authority-gate.helper';
import {
  PURPOSE_MULTIPLEXED_ROUTES,
  purposeOperation,
} from './purpose-operation-admission.helper';
import { manifestAdmitsRoute } from './runtime-operation-admission.helper';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from './staging-boot-policy.loader';

jest.setTimeout(120_000);

const PROFILE = join(
  __dirname,
  '../../test/fixtures/canonical-mount/docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md',
);
const text = readFileSync(PROFILE, 'utf8');
const LIST_A = new Set(
  [
    ...text
      .slice(text.indexOf('### A.'), text.indexOf('### B.'))
      .matchAll(/\| \d+ \| `(BP-[A-Z0-9-]+)`/g),
  ].map((m) => m[1]),
);
const ISSUE = 'backend:POST /api/v1/identity/invitations';
const ROUTES = Object.keys(PURPOSE_MULTIPLEXED_ROUTES);
const byExecution = new Map(
  RELEASE_CATALOGUE_ENTRIES.map((e) => [executionOperationId(e.binding), e]),
);

function req(routeId: string, decided: string | null, body?: unknown) {
  const [method, path] = routeId.replace(/^backend:/, '').split(' ');
  return {
    method,
    route: { path },
    body,
    ...(decided === null
      ? {}
      : {
          [RELEASE_AUTHORITY_ADMISSION]: {
            target_key: 'inv-authz-355',
            manifest_digest: null,
            generation: 1n,
            operation_id: decided,
            stream_bound: null,
          },
        }),
  };
}

function ctx(request: object): ExecutionContext & { reads: () => number } {
  let reads = 0;
  const http = {
    getRequest: <T>() => {
      reads += 1;
      return request as T;
    },
    getResponse: <T>() => ({}) as T,
    getNext: <T>() => (() => undefined) as T,
  };
  return {
    reads: () => reads,
    getClass: () => InvitationIssueGate,
    getHandler: () => ctx,
    getArgs: <T extends unknown[]>() => [request] as T,
    getArgByIndex: <T>() => request as T,
    switchToRpc: () => {
      throw new Error('http only');
    },
    switchToWs: () => {
      throw new Error('http only');
    },
    switchToHttp: () => http,
    getType: <T extends string>() => 'http' as T,
  };
}

/** Named: the admission term named the row (cells opened, a test double). */
function issueOutcome(request: object, release = EMPTY_RELEASE_ADMISSION) {
  let named = false;
  jest
    .spyOn(identityGate, 'assertRequirementAdmitted')
    .mockImplementation((row, admitted) => {
      if (admitted?.has(row)) named = true;
      else throw identityGate.operationDisabled();
    });
  try {
    new InvitationIssueGate(release).canActivate(ctx(request));
    return { admitted: true, named };
  } catch {
    return { admitted: false, named };
  } finally {
    jest.restoreAllMocks();
  }
}

const saved = process.env;
afterEach(() => {
  process.env = saved;
  jest.restoreAllMocks();
});
const production = () => {
  process.env = { ...saved, NODE_ENV: 'production' };
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
};

describe('INV-AUTHZ-355 purpose-multiplexed routes are admitted per purpose', () => {
  it('1. every listed purpose is a list A catalogue operation of that exact route', () => {
    expect(LIST_A.size).toBe(55);
    const problems: string[] = [];
    for (const [route, purposes] of Object.entries(PURPOSE_MULTIPLEXED_ROUTES))
      for (const [purpose, op] of Object.entries(purposes)) {
        const entry = RELEASE_CATALOGUE_ENTRIES.find(
          (e) => e.catalogue_operation_id === op.operation,
        );
        if (!entry) problems.push(`${route}#${purpose}: unknown operation`);
        else if (executionOperationId(entry.binding) !== route)
          problems.push(`${route}#${purpose}: bound elsewhere`);
        else if (entry.requirement_id !== op.row)
          problems.push(`${route}#${purpose}: row mismatch`);
        if (!LIST_A.has(op.row))
          problems.push(`${route}#${purpose}: ${op.row} not list A`);
      }
    expect(problems).toEqual([]);
  });

  it('2. completeness: a list A operation of a listed route is reachable through one purpose; non-list-A purposes are absent', () => {
    for (const route of ROUTES) {
      const entry = byExecution.get(route);
      const listed = Object.values(PURPOSE_MULTIPLEXED_ROUTES[route]).map(
        (p) => p.operation,
      );
      if (entry && LIST_A.has(entry.requirement_id))
        expect({ route, listed }).toEqual({
          route,
          listed: [entry.catalogue_operation_id],
        });
      else expect({ route, listed }).toEqual({ route, listed: [] });
    }
    // Invitation issue: staff (row 10, list A) listed; guardian (list B) not.
    expect(
      INVITATION_PURPOSES.filter((p) => purposeOperation(ISSUE, p)),
    ).toEqual(['staff']);
    expect(LIST_A.has('BP-GUARDIAN-LINK-001')).toBe(false);
    // No relationship purpose row is in list A, so no relationship route lists one.
    expect(
      RELATIONSHIP_PURPOSES.filter((p) => {
        const row = PURPOSE_REQUIREMENT[p];
        return row !== null && LIST_A.has(row);
      }),
    ).toEqual([]);
    // The separate accept handler has no catalogue operation (row 11 is setup_complete).
    expect(
      byExecution.has('backend:POST /api/v1/identity/invitations/accept'),
    ).toBe(false);
    expect(
      byExecution.get('backend:POST /api/v1/auth/web-session/setup/complete')
        ?.requirement_id,
    ).toBe('BP-INVITATION-ACCEPT-001');
  });

  it('3. every listed route is a compiled route', () => {
    const compiled = new Set(
      compiledRoutesOf(loadAppModule({ fullSurface: true })).map(
        (r) => `backend:${r.binding}`,
      ),
    );
    expect(ROUTES.filter((r) => !compiled.has(r))).toEqual([]);
  });

  it('4a. production: the route term never admits a listed route as a whole', () => {
    production();
    for (const route of ROUTES)
      expect({
        route,
        admitted: manifestAdmitsRoute(req(route, route)),
      }).toEqual({ route, admitted: false });
  });

  it('4b. production: InvitationIssueGate admits the staff purpose only', () => {
    production();
    const OTHER = 'backend:POST /api/v1/identity/invitations/:id/revoke';
    expect(issueOutcome(req(ISSUE, ISSUE))).toEqual({
      admitted: true,
      named: true,
    });
    expect(issueOutcome(req(ISSUE, ISSUE, { purpose: 'staff' }))).toEqual({
      admitted: true,
      named: true,
    });
    for (const body of [
      { purpose: 'guardian' },
      { purpose: 'STAFF' },
      { purpose: ['staff'] },
      { purpose: null },
    ])
      expect({ body, ...issueOutcome(req(ISSUE, ISSUE, body)) }).toEqual({
        body,
        admitted: false,
        named: false,
      });
    expect(issueOutcome(req(ISSUE, OTHER, { purpose: 'staff' }))).toEqual({
      admitted: false,
      named: false,
    });
    expect(issueOutcome(req(ISSUE, null, { purpose: 'staff' }))).toEqual({
      admitted: false,
      named: false,
    });
    // The committed register cells (005 PENDING) still refuse: owner step.
    expect(() =>
      new InvitationIssueGate(EMPTY_RELEASE_ADMISSION).canActivate(
        ctx(req(ISSUE, ISSUE, { purpose: 'staff' })),
      ),
    ).toThrow();
  });

  it('4c. development/test: the staging list decides and the request is unread', () => {
    process.env = { ...saved, NODE_ENV: 'test' };
    const staging: ReleaseAdmissionSet = {
      ...EMPTY_RELEASE_ADMISSION,
      admitted: identityGate.immutableSet(['BP-INVITATION-ISSUE-001'] as const),
      cellOverrides: { 'BP-INVITATION-ISSUE-001': { '005': 'APPLIES' } },
    };
    const context = ctx(req(ISSUE, null, { purpose: 'guardian' }));
    expect(new InvitationIssueGate(staging).canActivate(context)).toBe(true);
    expect(context.reads()).toBe(0);
  });
});
