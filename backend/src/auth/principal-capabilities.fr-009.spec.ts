import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrincipalCapabilitiesIssueGrantDto } from './dto/principal-capabilities.dto';
import { issueHarness } from './principal-capabilities.issue.spec-helper';
import {
  MemoryGrantStore,
  SCHOOL_B,
  T1,
  TEACHER,
  adminGrant,
  actor,
  issueDto,
  liveFor,
  pinClockToNow,
} from './principal-capabilities.spec-helper';

/** FR-009: exactly one effective-dated grant no wider than the grantor's server-derived ceiling. */
describe('FR-009 issue one grant within the derived delegation ceiling', () => {
  pinClockToNow();
  it('creates exactly one ACTIVE grant with provenance and an ISSUED event', async () => {
    const store = new MemoryGrantStore([adminGrant()]);
    const { issue } = issueHarness(store);
    const result = await issue();
    expect(liveFor(store, TEACHER)).toHaveLength(1);
    expect(result.grant).toEqual(
      expect.objectContaining({
        granted_by: actor().principalId,
        version: 1,
        status: 'ACTIVE',
      }),
    );
    expect(store.events).toEqual([
      expect.objectContaining({ kind: 'ISSUED', grant_id: result.grant.id }),
    ]);
  });

  it('rejects a caller-selected ceiling or role field before any service runs', async () => {
    const dto = plainToInstance(PrincipalCapabilitiesIssueGrantDto, {
      ...issueDto({ grantor_authority_stamp: 'a'.repeat(64) }),
      ceiling: 'owner',
      role: 'platform_admin',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual(['ceiling', 'role']);
  });

  it('refuses an operation the grantor does not hold, creating nothing', async () => {
    const store = new MemoryGrantStore([
      adminGrant({ operations: ['access.grant.issue', 'access.grant.read'] }),
    ]);
    const { issue } = issueHarness(store);
    await expect(
      issue({ operations: ['access.exit.fence'] }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.CEILING_EXCEEDED' });
    expect(liveFor(store, TEACHER)).toHaveLength(0);
  });

  it('refuses a foreign school as not found', async () => {
    const store = new MemoryGrantStore([adminGrant()]);
    store.orgs = store.orgs
      .filter((o) => o.id !== SCHOOL_B)
      .concat({ id: SCHOOL_B, tenant_id: 'other-tenant' });
    const { issue } = issueHarness(store);
    await expect(issue({ organization_id: SCHOOL_B })).rejects.toMatchObject({
      code: 'ACCESS.GRANT.NOT_FOUND',
    });
  });

  it('refuses a tenant-wide grant without tenant-wide issue authority', async () => {
    const store = new MemoryGrantStore([adminGrant()]);
    const { issue } = issueHarness(store);
    await expect(
      issue({
        scope_kind: 'TENANT',
        organization_id: undefined,
        operations: ['access.tenant_grant.issue'],
      }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.CEILING_EXCEEDED' });
    expect(
      store.grants.filter(
        (g) => g.tenant_id === T1 && g.principal_id === TEACHER,
      ),
    ).toHaveLength(0);
  });

  it('refuses a grant that drops a restriction the grantor holds', async () => {
    const store = new MemoryGrantStore([
      adminGrant({ forbidden_purposes: ['learner_safeguarding'] }),
    ]);
    const { issue } = issueHarness(store);
    await expect(issue()).rejects.toMatchObject({
      code: 'ACCESS.GRANT.CEILING_EXCEEDED',
    });
    await expect(
      issue({ forbidden_purposes: ['learner_safeguarding'] }),
    ).resolves.toBeDefined();
  });
});
