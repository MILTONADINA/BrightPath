import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { endNominations } from '../approver-grants/approver-grants-ending.helper';
import { nominations } from '../approver-grants/approver-grants-read.helper';
import {
  ADMIN,
  FAMILY,
  NOW,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { writeRoleGrant } from './role-grants/role-grant-issue.helper';

/**
 * feature-30 FR-036, INV-TRUTH-006: a permission read never decides on part of
 * a list. At its ceiling the operation works; one past it refuses by name and
 * writes nothing.
 */
beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

type World = ReturnType<typeof world>;
/** Ids that sort in the order given, so keyset pages are stable. */
const nth = (index: number) =>
  `a0000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
const many = (count: number, seed: (index: number) => unknown) => {
  for (let index = 0; index < count; index++) seed(index);
};
const rowCounts = (w: World) => [
  w.db.access_grants.rows.length,
  w.db.access_grant_events.rows.length,
  w.db.access_grant_revocations.rows.length,
  w.db.audit_logs.rows.length,
];

describe('the duties a person holds, past 200 (FR-036)', () => {
  /** PERSON holds `count` harmless duties at the sibling school. */
  function holding(count: number) {
    const w = world();
    many(count, (index) =>
      w.seed({
        id: nth(index),
        organization_id: SIBLING,
        principal_id: PERSON,
        role: null,
        operations: ['access.grant.read'],
      }),
    );
    return w;
  }
  const grantRole = (w: World) =>
    writeRoleGrant(w.tx, {
      tenantId: TENANT,
      organizationId: SCHOOL,
      principalId: PERSON,
      role: 'finance_approver',
      grantedBy: ADMIN,
      effectiveFrom: NOW,
      effectiveTo: null,
      intentId: randomUUID(),
      digest: 'digest-0004',
      now: NOW,
      auditAction: 'access.role_grant.issued',
    });

  it('grants the role when exactly 200 are held', async () => {
    await expect(grantRole(holding(200))).resolves.toMatchObject({
      principal_id: PERSON,
    });
  });

  it('refuses at 201 and writes nothing', async () => {
    const w = holding(201);
    const before = rowCounts(w);
    await expect(grantRole(w)).rejects.toMatchObject({
      code: 'ACCESS.GRANT.DUTY_CONFLICT',
    });
    expect(rowCounts(w)).toEqual(before);
  });

  it('does not count a revoked grant against the 200', async () => {
    const w = holding(201);
    w.db.access_grant_revocations.rows.push({
      id: randomUUID(),
      tenant_id: TENANT,
      organization_id: SIBLING,
      grant_id: nth(0),
    });
    await expect(grantRole(w)).resolves.toMatchObject({ principal_id: PERSON });
  });
});

describe('an approver lookup, past 200 unended rows (FR-036)', () => {
  function named(count: number) {
    const w = world();
    many(count, (index) =>
      w.nominated({ id: nth(index), principal_id: randomUUID() }),
    );
    return w;
  }
  // The check reads one family of one school, whoever holds it.
  const lookup = (w: World) =>
    nominations(w.tx, {
      tenantId: TENANT,
      organizationId: SCHOOL,
      family: FAMILY,
      at: NOW,
    });

  it('returns all of exactly 200', async () => {
    await expect(lookup(named(200))).resolves.toHaveLength(200);
  });

  it('refuses at 201 rather than return part of them', async () => {
    await expect(lookup(named(201))).rejects.toMatchObject({
      response: { code: 'APPROVER_LOOKUP_INCOMPLETE' },
    });
  });
});

describe('ending nominations, past 1000 unended rows (FR-036)', () => {
  function leaver(count: number) {
    const w = world();
    many(count, (index) => w.nominated({ id: nth(index), version: 1 }));
    return w;
  }
  const end = (w: World) =>
    endNominations(w.tx, {
      tenantId: TENANT,
      personId: PERSON,
      actorId: ADMIN,
      reason: 'gdpr_erasure',
      intent: (grant) => ({ intentId: grant.id, digest: 'digest-0005' }),
    });

  it('ends all of exactly 1000', async () => {
    const w = leaver(1000);
    const { ended } = await end(w);
    expect(ended).toHaveLength(1000);
    expect(w.db.access_grant_revocations.rows).toHaveLength(1000);
  });

  it('refuses at 1001 and ends none', async () => {
    const w = leaver(1001);
    const before = rowCounts(w);
    await expect(end(w)).rejects.toMatchObject({
      response: { code: 'APPROVER_ENDING_INCOMPLETE' },
    });
    expect(rowCounts(w)).toEqual(before);
  });
});
