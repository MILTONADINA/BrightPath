import { DomainException } from '../common/errors/domain.exception';
import type { ReleaseAdmissionSet } from '../release-authority/staging-boot-policy.loader';
import { EMPTY_RELEASE_ADMISSION } from '../release-authority/staging-boot-policy.loader';
import {
  GLOBAL_CRITERIA,
  type IdentityRequirementId,
} from './identity-requirement-gate';
import { IdentityAccountService } from './identity-account.service';
import {
  ADMIN,
  grantStoreFake,
  OUTSIDER,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  seedGrant,
  STAFF,
  table,
  TENANT_A,
  TENANT_B,
} from '../auth/role-grants/role-grants.spec-helper';

/**
 * FR-015 (BP-ACCOUNT-MULTITENANT-001): "the system MUST ensure that
 * select/switch only among a principal's current tenant and leaf-school
 * assignments". GET /identity/contexts and POST /identity/contexts/select
 * derive contexts from the principal's user_roles label rows AND its CURRENT
 * role grants (OWNER-GRANT-001), both predicated on the session tenant. The
 * invited, grant-only school administrator (no label, by design) therefore
 * sees and selects its granted school, and nothing else.
 */
const REQUIREMENT: IdentityRequirementId = 'BP-ACCOUNT-MULTITENANT-001';

function admitting(): ReleaseAdmissionSet {
  return {
    ...EMPTY_RELEASE_ADMISSION,
    admitted: new Set<IdentityRequirementId>([REQUIREMENT]),
    cellOverrides: {
      [REQUIREMENT]: Object.fromEntries(
        GLOBAL_CRITERIA.map((c) => [c, 'APPLIES']),
      ),
    },
  };
}

function build(labels: Record<string, unknown>[] = []) {
  const db = Object.assign(grantStoreFake(), {
    user_roles: table(labels, []),
  });
  const svc = new IdentityAccountService(db as never, admitting());
  return { db, svc };
}

const request = (sub: string, tenant = TENANT_A, extra = {}) =>
  ({ user: { sub, tenant_id: tenant, ...extra } }) as never;

describe('BP-ACCOUNT-MULTITENANT-001: identity contexts include current role grants', () => {
  it('BP-ACCOUNT-MULTITENANT-001: a grant-only school administrator lists exactly its granted school', async () => {
    const { db, svc } = build();
    seedGrant(db, { principal_id: ADMIN, organization_id: SCHOOL_A });
    // The same principal's grant row in ANOTHER tenant never reaches tenant A.
    seedGrant(db, {
      principal_id: ADMIN,
      tenant_id: TENANT_B,
      organization_id: SCHOOL_B,
    });
    // Another principal's grant at the sibling school is not ours.
    seedGrant(db, { principal_id: STAFF, organization_id: SCHOOL_A2 });
    await expect(svc.listContexts(request(ADMIN))).resolves.toEqual({
      items: [{ tenant_id: TENANT_A, organization_id: SCHOOL_A }],
      complete: true,
    });
    // The grant read is predicated on the session tenant and the principal.
    expect(db.access_grants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT_A,
          principal_id: ADMIN,
          scope_kind: 'SCHOOL',
          status: 'ACTIVE',
        }),
      }),
    );
  });

  it('BP-ACCOUNT-MULTITENANT-001: a grant-only school administrator selects its granted school and is denied a sibling', async () => {
    const { db, svc } = build();
    seedGrant(db, { principal_id: ADMIN, organization_id: SCHOOL_A });
    await expect(
      svc.selectContext(request(ADMIN), {
        organization_id: SCHOOL_A,
      } as never),
    ).resolves.toEqual({ tenant_id: TENANT_A, organization_id: SCHOOL_A });
    await expect(
      svc.selectContext(request(ADMIN), {
        organization_id: SCHOOL_A2,
      } as never),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('BP-ACCOUNT-MULTITENANT-001: label rows are never dropped and merge with grants', async () => {
    const { db, svc } = build([
      {
        user_id: ADMIN,
        tenant_id: TENANT_A,
        role: 'admin',
        organization_id: SCHOOL_A2,
      },
      // A label row of another tenant is not read.
      {
        user_id: ADMIN,
        tenant_id: TENANT_B,
        role: 'admin',
        organization_id: SCHOOL_B,
      },
    ]);
    seedGrant(db, { principal_id: ADMIN, organization_id: SCHOOL_A });
    await expect(svc.listContexts(request(ADMIN))).resolves.toEqual({
      items: [
        { tenant_id: TENANT_A, organization_id: SCHOOL_A },
        { tenant_id: TENANT_A, organization_id: SCHOOL_A2 },
      ],
      complete: true,
    });
  });

  it('BP-ACCOUNT-MULTITENANT-001: a label-only principal with no grant keeps its label contexts only', async () => {
    const { svc } = build([
      {
        user_id: STAFF,
        tenant_id: TENANT_A,
        role: 'teacher',
        organization_id: SCHOOL_A2,
      },
    ]);
    await expect(svc.listContexts(request(STAFF))).resolves.toEqual({
      items: [{ tenant_id: TENANT_A, organization_id: SCHOOL_A2 }],
      complete: true,
    });
  });

  it('BP-ACCOUNT-MULTITENANT-001: a revoked, ended or future grant yields no context', async () => {
    const { db, svc } = build();
    const revoked = seedGrant(db, {
      principal_id: ADMIN,
      organization_id: SCHOOL_A,
    });
    db.access_grant_revocations.rows.push({
      grant_id: revoked.id,
      tenant_id: TENANT_A,
    });
    seedGrant(db, {
      principal_id: ADMIN,
      organization_id: SCHOOL_A2,
      effective_to: new Date(Date.now() - 1000),
    });
    seedGrant(db, {
      principal_id: ADMIN,
      organization_id: SCHOOL_A2,
      effective_from: new Date(Date.now() + 86_400_000),
    });
    await expect(svc.listContexts(request(ADMIN))).resolves.toEqual({
      items: [],
      complete: true,
    });
  });

  it('BP-ACCOUNT-MULTITENANT-001: an impersonated request never reads the subject grants', async () => {
    const { db, svc } = build();
    seedGrant(db, { principal_id: ADMIN, organization_id: SCHOOL_A });
    await expect(
      svc.listContexts(request(ADMIN, TENANT_A, { actorSub: OUTSIDER })),
    ).resolves.toEqual({ items: [], complete: true });
    expect(db.access_grants.findMany).not.toHaveBeenCalled();
  });
});
