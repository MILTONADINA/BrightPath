import { type PrincipalOperationMetadata } from '../common/capabilities/principal-capabilities.capabilities';
import { decideAuthority } from '../common/graph-principal-capabilities-policy-helper';
import { type GrantRecord } from './principal-grant.store';
import {
  ADMIN,
  HOUR,
  NOW,
  OTHER,
  SCHOOL_A,
  SCHOOL_B,
  T1,
  T2,
  grant,
} from './principal-capabilities.spec-helper';

const OP = 'test.fixture.adverse';
const META: PrincipalOperationMetadata = {
  operationId: OP,
  scope: 'SCHOOL',
  relationship: 'NONE',
  purpose: 'NONE',
  time: 'GRANT_WINDOW',
  mfa: 'REQUIRED',
  duty: 'NONE',
  delegable: false,
  paths: ['request', 'job'],
};
const registry = { [OP]: META };
const baseQuery = {
  tenantId: T1,
  principalId: ADMIN,
  organizationId: SCHOOL_A,
  operationId: OP,
  at: NOW,
  context: { path: 'request' as const, mfaVerified: true },
};

/**
 * FR-006: independently constructed adverse fixtures. Each row builds its own
 * authorized fixture and a forbidden fixture that differs in exactly one
 * capability, elevation or scope fact, on the direct and the delayed path, so
 * deleting the matching check flips that row.
 */
describe('FR-006 adverse-fixture harness for every live check', () => {
  const authorized = (): GrantRecord => grant({ operations: [OP] });
  const adverse: [string, () => GrantRecord, Partial<typeof baseQuery>][] = [
    [
      'capability (operation)',
      () => grant({ operations: ['access.grant.read'] }),
      {},
    ],
    [
      'scope (sibling school)',
      () => grant({ operations: [OP], organization_id: SCHOOL_B }),
      {},
    ],
    ['scope (tenant)', () => grant({ operations: [OP], tenant_id: T2 }), {}],
    [
      'subject (other principal)',
      () => grant({ operations: [OP], principal_id: OTHER }),
      {},
    ],
    [
      'time (expired)',
      () =>
        grant({
          operations: [OP],
          effective_to: new Date(NOW.getTime() - HOUR),
        }),
      {},
    ],
    [
      'time (not yet effective)',
      () =>
        grant({
          operations: [OP],
          effective_from: new Date(NOW.getTime() + HOUR),
        }),
      {},
    ],
    [
      'state (revoked)',
      () => grant({ operations: [OP], status: 'REVOKED' }),
      {},
    ],
    [
      'elevation (step-up)',
      authorized,
      { context: { path: 'request', mfaVerified: false } },
    ],
    [
      'path (undeclared)',
      authorized,
      { context: { path: 'export' as never, mfaVerified: true } },
    ],
  ];

  for (const path of ['request', 'job'] as const) {
    describe(`${path} path`, () => {
      const q = { ...baseQuery, context: { ...baseQuery.context, path } };
      it('authorized fixture succeeds', () => {
        expect(decideAuthority([authorized()], q, registry).allowed).toBe(true);
      });
      it.each(adverse)(
        'forbidden fixture differing only in %s is denied',
        (_name, build, override) => {
          const query = {
            ...q,
            ...override,
            context: { ...q.context, ...(override.context ?? {}) },
          };
          if (override.context?.path)
            query.context.path = override.context.path;
          expect(decideAuthority([build()], query, registry).allowed).toBe(
            false,
          );
        },
      );
    });
  }
});
