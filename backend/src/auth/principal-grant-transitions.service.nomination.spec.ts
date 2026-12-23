import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import {
  issueHarness,
  transitionHarness,
} from './principal-capabilities.issue.spec-helper';
import {
  actor,
  adminGrant,
  grant,
  MemoryGrantStore,
  SCHOOL_A,
  SCHOOL_B,
  T1,
  TEACHER,
} from './principal-capabilities.spec-helper';
import { PrincipalGrantTransitionsService } from './principal-grant-transitions.service';
import { ErrorCode } from '../common/errors/error-codes';

/** feature-30 FR-025: a nomination is ended by withdrawal, nothing else. */
const FAMILY_OPERATION = 'school.named_approver.quiz.policy';

function setup() {
  const nomination = grant({
    principal_id: TEACHER,
    operations: [FAMILY_OPERATION],
  });
  const store = new MemoryGrantStore([adminGrant(), nomination]);
  return { store, nomination, service: transitionHarness(store) };
}
const dto = () => ({ intent_id: randomUUID(), expected_version: 1 });
const WITHDRAW_ONLY = {
  response: { code: 'APPROVER_NOMINATION_WITHDRAW_ONLY' },
  status: 409,
};

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

/** feature-30 FR-037: putting a grant back is held to the duty rules too. */
describe('a reinstatement beside a named approver (FR-037)', () => {
  const DUTY = 'access.grant.revoke';

  function world(named: boolean, pairSchool: string | null) {
    const revoked = grant({
      principal_id: TEACHER,
      operations: [DUTY],
      status: 'REVOKED',
    });
    const held = named
      ? [grant({ principal_id: TEACHER, operations: [FAMILY_OPERATION] })]
      : [];
    const store = new MemoryGrantStore([adminGrant(), revoked, ...held]);
    store.conflicts.push({
      operation_a: DUTY,
      operation_b: FAMILY_OPERATION,
      tenant_id: T1,
      organization_id: pairSchool,
    });
    const { service: grants } = issueHarness(store);
    const reinstate = async () => {
      const { authorityStamp } = await grants.delegableSet(
        actor(),
        'SCHOOL',
        SCHOOL_A,
        store,
        new Date(),
      );
      return new PrincipalGrantTransitionsService(grants).reinstate(
        actor(),
        revoked.id,
        { ...dto(), grantor_authority_stamp: authorityStamp },
      );
    };
    return { store, revoked, reinstate };
  }

  it.each([
    ['tenant-wide', null],
    ['recorded for the school', SCHOOL_A],
  ])('refuses under a pair %s', async (_label, pairSchool) => {
    const { store, revoked, reinstate } = world(true, pairSchool);
    await expect(reinstate()).rejects.toMatchObject({
      code: ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
    });
    expect(revoked.status).toBe('REVOKED');
    expect(store.events).toHaveLength(0);
  });

  /** The same, for a tenant-wide grant being put back. */
  function tenantWorld(
    over: Partial<Parameters<typeof grant>[0]>,
    pairSchool: string | null,
  ) {
    // A tenant grant holds tenant-scope operations only.
    const TENANT_DUTY = 'access.tenant_grant.revoke';
    const revoked = grant({
      scope_kind: 'TENANT',
      organization_id: null,
      principal_id: TEACHER,
      operations: [TENANT_DUTY],
      status: 'REVOKED',
    });
    const nomination = grant({
      principal_id: TEACHER,
      operations: [FAMILY_OPERATION],
      ...over,
    });
    const store = new MemoryGrantStore([
      adminGrant(),
      adminGrant({
        scope_kind: 'TENANT',
        organization_id: null,
        operations: ['access.tenant_grant.issue', TENANT_DUTY],
      }),
      revoked,
      nomination,
    ]);
    store.conflicts.push({
      operation_a: TENANT_DUTY,
      operation_b: FAMILY_OPERATION,
      tenant_id: T1,
      organization_id: pairSchool,
    });
    const { service: grants } = issueHarness(store);
    const reinstate = async () => {
      const { authorityStamp } = await grants.delegableSet(
        actor(),
        'TENANT',
        null,
        store,
        new Date(),
      );
      return new PrincipalGrantTransitionsService(grants).reinstate(
        actor(),
        revoked.id,
        { ...dto(), grantor_authority_stamp: authorityStamp },
      );
    };
    return { store, revoked, reinstate };
  }

  it.each([
    ['live, pair tenant-wide', {}, null],
    ['live, pair recorded for the school', {}, SCHOOL_A],
    ['at another school', { organization_id: SCHOOL_B }, null],
    [
      'scheduled',
      { effective_from: new Date(Date.now() + 200 * 86_400_000) },
      null,
    ],
  ])(
    'refuses a tenant-wide one beside a nomination %s',
    async (_label, over, pairSchool) => {
      const { store, revoked, reinstate } = tenantWorld(over, pairSchool);
      await expect(reinstate()).rejects.toMatchObject({
        code: ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
      });
      expect(revoked.status).toBe('REVOKED');
      expect(store.events).toHaveLength(0);
    },
  );

  it('takes the person lock before it reads what the person holds', async () => {
    const { store, reinstate } = world(false, null);
    const lock = jest.spyOn(store, 'lockPerson');
    const read = jest.spyOn(store, 'findHeldDuties');
    await reinstate();
    expect(lock).toHaveBeenCalledWith(T1, TEACHER);
    expect(lock.mock.invocationCallOrder[0]).toBeLessThan(
      read.mock.invocationCallOrder[0],
    );
  });

  it('refuses when the live read cannot show every duty held', async () => {
    const { store, reinstate } = world(false, null);
    // Cut only the read of the person, not the actor's own delegable set.
    const read = store.findLiveGrantSet.bind(store);
    jest
      .spyOn(store, 'findLiveGrantSet')
      .mockImplementation((input) =>
        input.principalId === TEACHER
          ? Promise.resolve({ grants: [], complete: false })
          : read(input),
      );
    await expect(reinstate()).rejects.toMatchObject({
      code: ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
    });
    expect(store.events).toHaveLength(0);
  });

  it('reinstates when the person holds nothing forbidden beside it', async () => {
    const { reinstate } = world(false, null);
    await expect(reinstate()).resolves.toMatchObject({ status: 'ACTIVE' });
  });
});

describe('grant transitions aimed at a nomination id (FR-025)', () => {
  it.each(['revoke', 'narrow', 'reinstate'] as const)(
    '%s answers the stable withdraw-only refusal and changes nothing',
    async (action) => {
      const { store, nomination, service } = setup();
      const before = structuredClone(nomination);
      await expect(
        service[action](actor(), nomination.id, {
          ...dto(),
          operations: [FAMILY_OPERATION],
          grantor_authority_stamp: '0'.repeat(64),
        }),
      ).rejects.toMatchObject(WITHDRAW_ONLY);
      expect(store.grants).toContainEqual(before);
      expect(store.events).toHaveLength(0);
    },
  );

  it('still refuses when the actor could delegate the nomination operation', async () => {
    const { store, nomination } = setup();
    const { service: grants } = issueHarness(store);
    // The ceiling passes: the delegable set really holds the operation.
    jest.spyOn(grants, 'delegableSet').mockResolvedValue({
      canIssue: true,
      scopeKind: 'SCHOOL',
      organizationId: SCHOOL_A,
      authorityStamp: '0'.repeat(64),
      operations: [
        {
          operationId: FAMILY_OPERATION,
          scopeKind: 'SCHOOL',
          organizationId: SCHOOL_A,
          forbiddenPurposes: [],
          purposes: [],
          effectiveTo: null,
          mfaCondition: 'NONE',
          grantId: 'admin-grant',
        },
      ],
    });
    const before = structuredClone(nomination);
    await expect(
      new PrincipalGrantTransitionsService(grants).revoke(
        actor(),
        nomination.id,
        dto(),
      ),
    ).rejects.toMatchObject(WITHDRAW_ONLY);
    expect(store.grants).toContainEqual(before);
    expect(store.events).toHaveLength(0);
  });

  it('keeps the non-disclosing answer for an actor who cannot see the grant', async () => {
    const { nomination, service } = setup();
    await expect(
      service.revoke(
        actor({ principalId: randomUUID() }),
        nomination.id,
        dto(),
      ),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.NOT_FOUND' });
  });
});
