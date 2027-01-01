/**
 * INV-AUTHZ-616 / feature 30 FR-103 (PROVISIONAL): a learner who is no longer
 * active is not answered through a learner self branch of a read.
 */
import type { ExecutionContext } from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';
import { asPrisma, matches, type Row } from '../testing/in-memory-where';
import { enforceParentChildAccess } from '../../students/students-profile-access.helper';
import {
  ParentChildGuard,
  validateParentChildAccess,
} from './parent-child.guard';
import { decideRelationshipRead } from './relationship-read-decision.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const LEARNER = '66666666-6666-4666-8666-666666666666';
const USER = '99999999-9999-4999-8999-999999999999';

const NOT_LIVE: [string, Row][] = [
  ['withdrawn', { current_status: 'withdrawn' }],
  ['graduated', { current_status: 'graduated' }],
  ['soft-deleted', { deleted_at: new Date('2026-11-01T00:00:00Z') }],
];

function store(over: Row = {}) {
  const row: Row = {
    id: LEARNER,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    profile_id: USER,
    deleted_at: null,
    current_status: 'active',
    ...over,
  };
  return asPrisma({
    students: {
      findFirst: async ({ where }: { where: Row }) =>
        matches(row, where) ? row : null,
    },
    guardians: { findFirst: async () => null, findMany: async () => [] },
    learner_relationships: { findMany: async () => [] },
    organizations: { findMany: async () => [] },
  });
}

const guard = (over: Row) => {
  const request = {
    user: { sub: USER, tenant_id: TENANT },
    authorizedRoles: ['student'],
    params: { studentId: LEARNER },
    query: {},
    body: {},
  };
  return new ParentChildGuard(store(over)).canActivate({
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as ExecutionContext);
};

const decide = (over: Row) =>
  decideRelationshipRead(store(over), {
    userId: USER,
    tenantId: TENANT,
    studentId: LEARNER,
    purposes: ['guardian', 'payer'],
    env: {},
  });

const byProfile = (over: Row) =>
  enforceParentChildAccess(
    store(over),
    { id: LEARNER, organization_id: SCHOOL },
    TENANT,
    { userId: USER, roles: ['student'] },
  );

describe('INV-AUTHZ-616 learner self branches', () => {
  it('still answer an active learner', async () => {
    await expect(guard({})).resolves.toBe(true);
    await expect(decide({})).resolves.toMatchObject({ audience: 'self' });
    await expect(byProfile({})).resolves.toBe(true);
  });

  it.each(NOT_LIVE)('refuse a %s learner', async (_name, over) => {
    await expect(guard(over)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(decide(over)).resolves.toMatchObject({ audience: null });
    await expect(byProfile(over)).resolves.toBe(false);
  });

  it('leave the payment self-check as it was', async () => {
    await expect(
      validateParentChildAccess(
        store({ current_status: 'withdrawn' }),
        USER,
        LEARNER,
        ['student'],
        TENANT,
      ),
    ).resolves.toBeUndefined();
  });
});
