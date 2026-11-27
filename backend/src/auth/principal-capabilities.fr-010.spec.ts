import { issueHarness } from './principal-capabilities.issue.spec-helper';
import {
  ADMIN,
  MemoryGrantStore,
  SCHOOL_A,
  SCHOOL_B,
  T1,
  TEACHER,
  adminGrant,
  grant,
  liveFor,
  pinClockToNow,
} from './principal-capabilities.spec-helper';

/** FR-010: self-escalation, sibling school, conflicting duty, stale grantor and duplicates are denied before a grant exists. */
describe('FR-010 adverse grant-issue cases create no active grant', () => {
  pinClockToNow();
  it('self-escalation is refused', async () => {
    const store = new MemoryGrantStore([adminGrant()]);
    await expect(
      issueHarness(store).issue({ principal_id: ADMIN }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.SELF_ESCALATION' });
    expect(store.grants).toHaveLength(1);
  });

  it('a sibling-school grant is refused when the grantor holds only this school', async () => {
    const store = new MemoryGrantStore([
      adminGrant({ organization_id: SCHOOL_A }),
    ]);
    await expect(
      issueHarness(store).issue({ organization_id: SCHOOL_B }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.CEILING_EXCEEDED' });
    expect(liveFor(store, TEACHER)).toHaveLength(0);
  });

  it('a school-named conflicting duty is refused', async () => {
    const store = new MemoryGrantStore([
      adminGrant(),
      grant({ principal_id: TEACHER, operations: ['access.grant.issue'] }),
    ]);
    store.conflicts.push({
      tenant_id: T1,
      organization_id: SCHOOL_A,
      operation_a: 'access.grant.issue',
      operation_b: 'access.grant.revoke',
    });
    await expect(
      issueHarness(store).issue({ operations: ['access.grant.revoke'] }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.DUTY_CONFLICT' });
    expect(liveFor(store, TEACHER)).toHaveLength(1);
  });

  it('a stale grantor (own access changed after reading the stamp) is refused', async () => {
    const own = adminGrant();
    const store = new MemoryGrantStore([own]);
    const { service, issue } = issueHarness(store);
    const stamp = (
      await service.delegableSet(
        {
          tenantId: T1,
          principalId: ADMIN,
          impersonated: false,
          mfaVerified: true,
        },
        'SCHOOL',
        SCHOOL_A,
        store,
      )
    ).authorityStamp;
    own.version = 2;
    await expect(
      issue({ grantor_authority_stamp: stamp }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.STALE_GRANTOR' });
    expect(liveFor(store, TEACHER)).toHaveLength(0);
  });

  it('a concurrent duplicate under a different intent is refused', async () => {
    const store = new MemoryGrantStore([adminGrant()]);
    const { issue } = issueHarness(store);
    await issue();
    await expect(issue()).rejects.toMatchObject({
      code: 'ACCESS.GRANT.DUPLICATE',
    });
    expect(liveFor(store, TEACHER)).toHaveLength(1);
  });

  it('an impersonating actor cannot issue', async () => {
    const store = new MemoryGrantStore([adminGrant()]);
    const who = {
      tenantId: T1,
      principalId: ADMIN,
      impersonated: true,
      mfaVerified: true,
    };
    await expect(issueHarness(store).issue({}, who)).rejects.toMatchObject({
      code: 'ACCESS.GRANT.SELF_ESCALATION',
    });
  });

  it('without step-up the grantor has no issue authority', async () => {
    const store = new MemoryGrantStore([adminGrant()]);
    const who = {
      tenantId: T1,
      principalId: ADMIN,
      impersonated: false,
      mfaVerified: false,
    };
    await expect(issueHarness(store).issue({}, who)).rejects.toMatchObject({
      code: 'ACCESS.GRANT.CEILING_EXCEEDED',
    });
  });
});
