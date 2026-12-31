import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { approverOperation } from '../approver-grants/approver-families';
import {
  actor,
  FAMILY,
  NOW,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';
import * as capabilities from './principal-capabilities.helper';
import { issueGrantIn } from './principal-grant-issue.helper';
import { createPrismaGrantStore } from './principal-grant.store';
import { assertReinstatementDuties } from './principal-grant-transitions.service-duty.helper';

/**
 * feature-30 FR-038: the reverse order. A nomination comes first, then a grant
 * of the duty forbidden beside it. The real issue body and the real store run
 * over the in-memory database; the ceiling is not what is under test.
 */
const HELD = 'BP-FIN-CORRECTION-001:APPROVE';
const PAIR = { operation_a: HELD, operation_b: approverOperation(FAMILY) };
const REFUSED = { code: ErrorCode.ACCESS_GRANT_DUTY_CONFLICT };
const DAY = 86_400_000;
const LATER = new Date(Date.now() + 10 * DAY);
type World = ReturnType<typeof world>;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
beforeEach(() => {
  jest
    .spyOn(capabilities, 'assertWithinCeiling')
    .mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

/** A world with the pair recorded tenant-wide, or for one school. */
function paired(pairSchool: string | null = null) {
  const w = world();
  w.db.access_duty_conflicts.rows.push({
    ...PAIR,
    tenant_id: TENANT,
    organization_id: pairSchool,
  });
  return w;
}

function grant(w: World, school: string | null) {
  const scope = school ? 'SCHOOL' : 'TENANT';
  return issueGrantIn(
    {
      delegableSet: () =>
        Promise.resolve({
          scopeKind: scope,
          organizationId: school,
          authorityStamp: 'stamp',
          canIssue: true,
          operations: [],
        }),
    },
    createPrismaGrantStore(w.tx),
    actor(),
    {
      intent_id: randomUUID(),
      principal_id: PERSON,
      grantor_authority_stamp: 'stamp',
      scope_kind: scope,
      organization_id: school ?? undefined,
      operations: [HELD],
      mfa_condition: 'NONE',
    },
    {
      scope_kind: scope,
      organization_id: school,
      operations: [HELD],
      purposes: [],
      forbidden_purposes: [],
      mfa_condition: 'NONE',
      delegable: false,
      effective_from: NOW,
      effective_to: null,
    },
    'digest',
    NOW,
  );
}

async function refusedWritingNothing(w: World, school: string | null) {
  const before = w.db.access_grants.rows.length;
  await expect(grant(w, school)).rejects.toMatchObject(REFUSED);
  expect(w.db.access_grants.rows).toHaveLength(before);
  expect(w.db.access_grant_events.rows).toHaveLength(0);
}

/** Appends `count` withdrawn nominations that sort before anything else. */
function withdrawnHistory(w: World, count: number) {
  for (let index = 0; index < count; index++) {
    const id = `a-${String(index).padStart(3, '0')}`;
    w.nominated({ id });
    w.db.access_grant_revocations.rows.push({
      id: `w-${index}`,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grant_id: id,
    });
  }
}

describe('a tenant-wide grant after a school nomination (FR-038)', () => {
  it.each([
    ['live, pair tenant-wide', null, {}],
    ['live, pair recorded for the school', SCHOOL, {}],
    ['at a second school', null, { organization_id: SIBLING }],
    ['scheduled', null, { effective_from: LATER }],
  ])('is refused beside a nomination %s', async (_label, pairSchool, over) => {
    const w = paired(pairSchool);
    w.nominated(over);
    await refusedWritingNothing(w, null);
  });

  it('is refused beside a school grant that has not started', async () => {
    const w = paired();
    w.seed({
      role: null,
      principal_id: PERSON,
      operations: [approverOperation(FAMILY)],
      effective_from: LATER,
    });
    await refusedWritingNothing(w, null);
  });

  it('is refused behind a long withdrawn history', async () => {
    const w = paired();
    withdrawnHistory(w, 201);
    w.nominated({ id: 'z-live' });
    await refusedWritingNothing(w, null);
  });

  it.each([
    ['ended', { effective_to: new Date(Date.now() - 21 * DAY) }],
    ['revoked', { status: 'REVOKED' }],
    ['of another tenant', { tenant_id: SIBLING }],
    ['of another person', { principal_id: SIBLING }],
  ])('is issued beside a nomination %s', async (_label, over) => {
    const w = paired();
    w.nominated(over);
    await expect(grant(w, null)).resolves.toMatchObject({ replayed: false });
  });

  it('is issued after the nomination was withdrawn', async () => {
    const w = paired();
    withdrawnHistory(w, 1);
    await expect(grant(w, null)).resolves.toMatchObject({ replayed: false });
  });

  it('takes the person lock before it reads anything the person holds', async () => {
    const w = world();
    await grant(w, null);
    const read = w.db.access_grants.findMany.mock.calls.findIndex(
      ([args]) => args.where?.principal_id === PERSON,
    );
    // Twice: the writer's lock, then the held-duty read's own (feature 82).
    expect(w.db.$executeRaw).toHaveBeenCalledTimes(2);
    expect(w.db.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      w.db.access_grants.findMany.mock.invocationCallOrder[read],
    );
  });
});

describe('a school grant beside a scheduled nomination (FR-038)', () => {
  it('is refused', async () => {
    const w = paired();
    w.nominated({ effective_from: LATER });
    await refusedWritingNothing(w, SCHOOL);
  });

  it('is issued when the scheduled nomination is at another school', async () => {
    const w = paired();
    w.nominated({ effective_from: LATER, organization_id: SIBLING });
    await expect(grant(w, SCHOOL)).resolves.toMatchObject({ replayed: false });
  });
});

describe('duty rules past their cap (FR-038)', () => {
  function tooMany() {
    const w = world();
    for (let index = 0; index < 201; index++)
      w.db.access_duty_conflicts.rows.push({
        operation_a: `duty-a-${index}`,
        operation_b: `duty-b-${index}`,
        tenant_id: TENANT,
        organization_id: null,
      });
    return w;
  }

  it('refuses an issue', async () => {
    await refusedWritingNothing(tooMany(), null);
  });

  it('refuses a reinstatement', async () => {
    const w = tooMany();
    await expect(
      assertReinstatementDuties(
        createPrismaGrantStore(w.tx),
        {
          id: randomUUID(),
          tenant_id: TENANT,
          scope_kind: 'TENANT',
          organization_id: null,
          principal_id: PERSON,
          operations: [HELD],
          purposes: [],
          forbidden_purposes: [],
          mfa_condition: 'NONE',
          delegable: false,
          effective_from: NOW,
          effective_to: null,
          status: 'REVOKED',
          version: 1,
          parent_grant_id: null,
          granted_by: SIBLING,
          intent_id: randomUUID(),
          request_digest: 'digest',
          grant_key: 'key',
          created_at: NOW,
        },
        NOW,
      ),
    ).rejects.toMatchObject(REFUSED);
  });
});
