import { randomUUID } from 'node:crypto';
import {
  AUTHORITY_PATHS,
  PRINCIPAL_OPERATION_METADATA,
} from '../common/capabilities/principal-capabilities.capabilities';
import { transitionHarness } from './principal-capabilities.issue.spec-helper';
import { recheckDelayedWork } from '../common/graph-principal-capabilities-policy-helper';
import {
  ADMIN,
  MemoryGrantStore,
  SCHOOL_A,
  SCHOOL_B,
  T1,
  TEACHER,
  actor,
  adminGrant,
  grant,
  liveFor,
} from './principal-capabilities.spec-helper';

/** FR-016: revoking removes one live grant without deleting the principal or unrelated grants. */
const OP = 'test.fixture.revocable';

describe('FR-016 revoke one grant', () => {
  beforeAll(() => {
    PRINCIPAL_OPERATION_METADATA[OP] = {
      operationId: OP,
      scope: 'SCHOOL',
      relationship: 'NONE',
      purpose: 'NONE',
      time: 'GRANT_WINDOW',
      mfa: 'NONE',
      duty: 'NONE',
      delegable: true,
      paths: AUTHORITY_PATHS,
    };
  });
  afterAll(() => {
    delete PRINCIPAL_OPERATION_METADATA[OP];
  });

  const setup = () => {
    const target = grant({
      principal_id: TEACHER,
      operations: ['access.grant.read', OP],
    });
    const unrelated = grant({
      principal_id: TEACHER,
      operations: ['access.exit.fence'],
    });
    const admin = adminGrant();
    admin.operations.push(OP);
    const store = new MemoryGrantStore([admin, target, unrelated]);
    return { store, target, unrelated, svc: transitionHarness(store) };
  };

  it('revokes only the target; the unrelated grant and the principal stay', async () => {
    const { store, target, unrelated, svc } = setup();
    const result = await svc.revoke(actor(), target.id, {
      intent_id: randomUUID(),
      expected_version: 1,
    });
    expect(result.status).toBe('REVOKED');
    expect(liveFor(store, TEACHER, new Date()).map((g) => g.id)).toEqual([
      unrelated.id,
    ]);
    expect(store.grants).toHaveLength(3);
  });

  it.each([
    'replay',
    'event',
    'export',
    'file',
    'job',
    'provider_effect',
  ] as const)('%s after revocation denies new work', async (path) => {
    const { store, target, svc } = setup();
    const work = {
      path,
      tenantId: T1,
      organizationId: SCHOOL_A,
      principalId: TEACHER,
      operationId: OP,
      initiatedAt: new Date(0),
    };
    expect((await recheckDelayedWork(store, work, new Date())).outcome).toBe(
      'PROCEED',
    );
    await svc.revoke(actor(), target.id, {
      intent_id: randomUUID(),
      expected_version: 1,
    });
    expect((await recheckDelayedWork(store, work, new Date())).outcome).toBe(
      'DENY',
    );
  });

  it('a reinstatement racing a revocation: the later compare-and-set loses with a typed conflict', async () => {
    const { target, svc, store } = setup();
    await svc.revoke(actor(), target.id, {
      intent_id: randomUUID(),
      expected_version: 1,
    });
    const stamp = (
      await (
        svc as unknown as { grants: { delegableSet: Function } }
      ).grants.delegableSet(actor(), 'SCHOOL', SCHOOL_A, store)
    ).authorityStamp;
    const reinstated = await svc.reinstate(actor(), target.id, {
      intent_id: randomUUID(),
      expected_version: 2,
      grantor_authority_stamp: stamp,
    });
    expect(reinstated.status).toBe('ACTIVE');
    await expect(
      svc.revoke(actor(), target.id, {
        intent_id: randomUUID(),
        expected_version: 2,
      }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.VERSION_CONFLICT' });
  });

  it('a retried revocation intent replays instead of failing', async () => {
    const { target, svc } = setup();
    const intent = randomUUID();
    await svc.revoke(actor(), target.id, {
      intent_id: intent,
      expected_version: 1,
    });
    await expect(
      svc.revoke(actor(), target.id, {
        intent_id: intent,
        expected_version: 1,
      }),
    ).resolves.toMatchObject({ id: target.id });
  });

  it('a grant outside the actor scope is not disclosed', async () => {
    const { store, svc } = setup();
    const elsewhere = grant({
      principal_id: TEACHER,
      organization_id: SCHOOL_B,
    });
    store.grants.push(elsewhere);
    await expect(
      svc.revoke(actor(), elsewhere.id, {
        intent_id: randomUUID(),
        expected_version: 1,
      }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.NOT_FOUND' });
  });

  it('a revoker cannot revoke access more privileged than their own', async () => {
    const { store, svc } = setup();
    const bigger = grant({
      principal_id: TEACHER,
      operations: ['access.tenant_grant.issue', 'access.grant.read'],
    });
    store.grants.push(bigger);
    await expect(
      svc.revoke(actor(), bigger.id, {
        intent_id: randomUUID(),
        expected_version: 1,
      }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.CEILING_EXCEEDED' });
  });

  it('the revoker identity never comes from the target grant', async () => {
    const { target, svc } = setup();
    await expect(
      svc.revoke({ ...actor(), principalId: TEACHER }, target.id, {
        intent_id: randomUUID(),
        expected_version: 1,
      }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.NOT_FOUND' });
    expect(ADMIN).not.toBe(TEACHER);
  });
});
