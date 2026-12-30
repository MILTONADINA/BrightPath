import { decideAuthority } from '../common/graph-principal-capabilities-policy-helper';
import { PrincipalCapabilitiesController } from './principal-capabilities.controller';
import { composeCustomRole } from './principal-custom-role.helper';
import { deriveDelegableSet } from './principal-capabilities.helper';
import { issueHarness } from './principal-capabilities.issue.spec-helper';
import {
  ADMIN,
  MemoryGrantStore,
  NOW,
  SCHOOL_A,
  SCHOOL_B,
  T1,
  TEACHER,
  actor,
  adminGrant,
  grant,
  pinClockToNow,
} from './principal-capabilities.spec-helper';

const SAFEGUARDED = 'learner_safeguarding';
const READ = 'access.grant.read';
const q = (purpose: string) => ({
  tenantId: T1,
  principalId: TEACHER,
  organizationId: SCHOOL_A,
  operationId: READ,
  at: NOW,
  context: { path: 'request' as const, mfaVerified: false, purpose },
});
const derive = (
  grants: ReturnType<typeof adminGrant>[],
  organizationId = SCHOOL_A,
) =>
  deriveDelegableSet(grants, {
    tenantId: T1,
    grantorId: ADMIN,
    scopeKind: 'SCHOOL',
    organizationId,
    at: NOW,
    mfaVerified: true,
  });

describe('BP-CUSTOM-ROLE-COMPOSITION-001 FR-007 composition preserves every restriction', () => {
  pinClockToNow();
  const delegable = derive([adminGrant()]);
  const forbidding = {
    operations: [READ],
    purposes: [],
    forbidden_purposes: [SAFEGUARDED],
  };
  const allowing = {
    operations: [READ],
    purposes: [SAFEGUARDED, 'teaching'],
    forbidden_purposes: [],
  };
  const asGrants = (
    components: {
      operations: string[];
      purposes: string[];
      forbidden_purposes: string[];
    }[],
  ) => components.map((c) => grant({ principal_id: TEACHER, ...c }));

  it('BP-CUSTOM-ROLE-COMPOSITION-001 FR-007: the union of the raw grants would allow the safeguarded purpose (the hazard)', () => {
    expect(decideAuthority(asGrants([allowing]), q(SAFEGUARDED)).allowed).toBe(
      true,
    );
  });

  it('BP-CUSTOM-ROLE-COMPOSITION-001 FR-007: the composed grants deny the safeguarded purpose although one component allowed it', () => {
    const composed = composeCustomRole([forbidding, allowing], delegable);
    expect(
      decideAuthority(asGrants(composed.components), q(SAFEGUARDED)),
    ).toMatchObject({
      allowed: false,
      reason: 'PURPOSE_FORBIDDEN',
    });
    for (const component of composed.components)
      expect(component.forbidden_purposes).toEqual([SAFEGUARDED]);
  });

  it('BP-CUSTOM-ROLE-COMPOSITION-001 FR-007: the composition order never changes the denial', () => {
    const composed = composeCustomRole([allowing, forbidding], delegable);
    expect(
      decideAuthority(asGrants(composed.components), q(SAFEGUARDED)).allowed,
    ).toBe(false);
  });

  it('BP-CUSTOM-ROLE-COMPOSITION-001 FR-007: the unrestricted purpose still succeeds (authorized counterpart)', () => {
    const composed = composeCustomRole([forbidding, allowing], delegable);
    expect(
      decideAuthority(asGrants(composed.components), q('teaching')),
    ).toMatchObject({ allowed: true });
  });

  it('BP-CUSTOM-ROLE-COMPOSITION-001 FR-007: a component whose only purposes are forbidden elsewhere is refused, not emptied into a wildcard', () => {
    const onlyForbidden = {
      operations: [READ],
      purposes: [SAFEGUARDED],
      forbidden_purposes: [],
    };
    expect(() =>
      composeCustomRole([forbidding, onlyForbidden], delegable),
    ).toThrow(expect.objectContaining({ code: 'VALIDATION.FIELD_INVALID' }));
  });

  it('BP-CUSTOM-ROLE-COMPOSITION-001 FR-007: a re-grant cannot drop the grantor restriction, but can keep it', async () => {
    const store = new MemoryGrantStore([
      adminGrant({ forbidden_purposes: [SAFEGUARDED] }),
    ]);
    const { issue } = issueHarness(store);
    await expect(
      issue({ operations: [READ], forbidden_purposes: [] }),
    ).rejects.toMatchObject({
      code: 'ACCESS.GRANT.CEILING_EXCEEDED',
    });
    expect(store.grants).toHaveLength(1);
    const issued = await issue({
      operations: [READ],
      forbidden_purposes: [SAFEGUARDED],
    });
    expect(issued.grant).toMatchObject({ forbidden_purposes: [SAFEGUARDED] });
  });
});

describe('BP-CUSTOM-ROLE-COMPOSITION-001 FR-008 composer shows exact scope and only delegable operations', () => {
  pinClockToNow();
  const controllerFor = (store: MemoryGrantStore) => {
    const { service } = issueHarness(store);
    const controller = new PrincipalCapabilitiesController(
      service,
      {} as never,
      {} as never,
    );
    const req = { principalActor: actor() } as never;
    return (query: {
      scope_kind: 'SCHOOL' | 'TENANT';
      organization_id?: string;
    }) => controller.delegable(req, query as never);
  };

  it('BP-CUSTOM-ROLE-COMPOSITION-001 FR-008: the delegable endpoint returns the exact scope and exactly the actor delegable operations', async () => {
    const store = new MemoryGrantStore([
      adminGrant(),
      grant({ operations: ['access.exit.read'], delegable: false }),
    ]);
    const set = await controllerFor(store)({
      scope_kind: 'SCHOOL',
      organization_id: SCHOOL_A,
    });
    expect(set).toMatchObject({
      canIssue: true,
      scopeKind: 'SCHOOL',
      organizationId: SCHOOL_A,
    });
    const ids = [...new Set(set.operations.map((o) => o.operationId))].sort();
    expect(ids).toEqual([
      'access.custom_role.compose',
      'access.exit.fence',
      'access.grant.issue',
      'access.grant.narrow',
      'access.grant.read',
      'access.grant.reinstate',
      'access.grant.revoke',
    ]);
    expect(ids).not.toContain('access.exit.read');
    expect(
      set.operations.every(
        (o) => o.organizationId === SCHOOL_A && o.scopeKind === 'SCHOOL',
      ),
    ).toBe(true);
  });

  it('BP-CUSTOM-ROLE-COMPOSITION-001 FR-008: an actor who cannot issue sees no operations at all', async () => {
    const store = new MemoryGrantStore([
      grant({ operations: [READ], delegable: true }),
    ]);
    await expect(
      controllerFor(store)({
        scope_kind: 'SCHOOL',
        organization_id: SCHOOL_A,
      }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.NOT_FOUND' });
  });

  it('BP-CUSTOM-ROLE-COMPOSITION-001 FR-008: authority at another school is not shown for this school', async () => {
    const store = new MemoryGrantStore([
      adminGrant({ organization_id: SCHOOL_B }),
    ]);
    const show = controllerFor(store);
    await expect(
      show({ scope_kind: 'SCHOOL', organization_id: SCHOOL_A }),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.NOT_FOUND' });
    expect(
      await show({ scope_kind: 'SCHOOL', organization_id: SCHOOL_B }),
    ).toMatchObject({ canIssue: true, organizationId: SCHOOL_B });
  });

  it('BP-CUSTOM-ROLE-COMPOSITION-001 FR-008: a school outside the tenant is not disclosed', async () => {
    const show = controllerFor(new MemoryGrantStore([adminGrant()]));
    await expect(
      show({
        scope_kind: 'SCHOOL',
        organization_id: '20000000-0000-4000-8000-0000000000ff',
      }),
    ).rejects.toMatchObject({
      code: 'ACCESS.GRANT.NOT_FOUND',
    });
  });

  it('BP-CUSTOM-ROLE-COMPOSITION-001 FR-008: composing an operation outside the shown set is refused, one inside succeeds', () => {
    const shown = derive([
      adminGrant({ operations: ['access.grant.issue', READ] }),
    ]);
    expect(() =>
      composeCustomRole(
        [
          {
            operations: ['access.exit.fence'],
            purposes: [],
            forbidden_purposes: [],
          },
        ],
        shown,
      ),
    ).toThrow(
      expect.objectContaining({ code: 'ACCESS.OPERATION.NOT_DELEGABLE' }),
    );
    expect(
      composeCustomRole(
        [{ operations: [READ], purposes: [], forbidden_purposes: [] }],
        shown,
      ).operations,
    ).toEqual([READ]);
  });
});
