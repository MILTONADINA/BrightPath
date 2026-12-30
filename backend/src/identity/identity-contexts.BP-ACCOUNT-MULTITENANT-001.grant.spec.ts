import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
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
      next_cursor: null,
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
      next_cursor: null,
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
      next_cursor: null,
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
      next_cursor: null,
    });
  });

  it('BP-ACCOUNT-MULTITENANT-001: a grant read that hit its row cap is not the context list: 200 live rows, then a live grant at a second school', async () => {
    // The read takes at most 200 LIVE rows ordered by id (row 87b: revoked
    // rows no longer count toward the cap): the window holds 200 live grants
    // at school A and cuts off the live grant at school A2. Listing [A] with
    // complete: true would claim A is the principal's only school.
    const { db, svc } = build();
    const id = (n: number) =>
      `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
    for (let n = 1; n <= 200; n += 1) {
      seedGrant(db, {
        id: id(n),
        principal_id: ADMIN,
        organization_id: SCHOOL_A,
      });
    }
    seedGrant(db, {
      id: id(201),
      principal_id: ADMIN,
      organization_id: SCHOOL_A2,
      role: 'teacher',
    });
    await expect(svc.listContexts(request(ADMIN))).rejects.toMatchObject({
      code: ErrorCode.IDENTITY_CONTEXT_DENIED,
    });
    // Selecting a school the read DID prove live is a per-context yes/no
    // answer (each returned row is true), so it stays available.
    await expect(
      svc.selectContext(request(ADMIN), {
        organization_id: SCHOOL_A,
      } as never),
    ).resolves.toEqual({ tenant_id: TENANT_A, organization_id: SCHOOL_A });
  });

  it('BP-ACCOUNT-MULTITENANT-001: 199 revoked rows, then live grants at two schools, list both schools as a complete read (revoked rows do not use the cap, row 87b)', async () => {
    const { db, svc } = build();
    const id = (n: number) =>
      `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
    for (let n = 1; n <= 199; n += 1) {
      const old = seedGrant(db, {
        id: id(n),
        principal_id: ADMIN,
        organization_id: SCHOOL_A,
      });
      db.access_grant_revocations.rows.push({
        grant_id: old.id,
        tenant_id: TENANT_A,
      });
    }
    seedGrant(db, {
      id: id(200),
      principal_id: ADMIN,
      organization_id: SCHOOL_A,
    });
    seedGrant(db, {
      id: id(201),
      principal_id: ADMIN,
      organization_id: SCHOOL_A2,
      role: 'teacher',
    });
    await expect(svc.listContexts(request(ADMIN))).resolves.toEqual({
      items: [
        { tenant_id: TENANT_A, organization_id: SCHOOL_A },
        { tenant_id: TENANT_A, organization_id: SCHOOL_A2 },
      ],
      complete: true,
      next_cursor: null,
    });
  });

  it('BP-ACCOUNT-MULTITENANT-001: a capped read gives one refusal whether or not the principal has any live context', async () => {
    // INV-VERIFY-013: the refusal depends on the read hitting its cap only,
    // never on how many of the capped rows (or labels) are live, so it says
    // nothing about the principal's live grants beyond "the read was capped".
    const id = (n: number) =>
      `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
    // Row 87b: the cap counts LIVE rows. 200 live grants reach it; the number
    // of revoked rows sorted before them (`revokedBefore`) changes nothing.
    const capped = (
      revokedBefore: number,
      labels: Record<string, unknown>[] = [],
    ) => {
      const { db, svc } = build(labels);
      for (let n = 1; n <= revokedBefore; n += 1) {
        const row = seedGrant(db, {
          id: id(n),
          principal_id: ADMIN,
          organization_id: SCHOOL_A,
        });
        db.access_grant_revocations.rows.push({
          grant_id: row.id,
          tenant_id: TENANT_A,
        });
      }
      for (let n = 1; n <= 200; n += 1) {
        seedGrant(db, {
          id: id(1000 + n),
          principal_id: ADMIN,
          organization_id: n % 2 === 0 ? SCHOOL_A : SCHOOL_A2,
        });
      }
      return svc.listContexts(request(ADMIN)).then(
        () => 'resolved',
        (e: unknown) => {
          const d = e as DomainException;
          return JSON.stringify([d.code, d.getStatus(), d.getResponse()]);
        },
      );
    };
    const none = await capped(0);
    expect(none).not.toBe('resolved');
    expect(JSON.parse(none)[0]).toBe(ErrorCode.IDENTITY_CONTEXT_DENIED);
    expect(JSON.parse(none)[1]).toBe(404);
    expect(await capped(2)).toBe(none);
    expect(await capped(200)).toBe(none);
    expect(
      await capped(0, [
        {
          user_id: ADMIN,
          tenant_id: TENANT_A,
          role: 'teacher',
          organization_id: SCHOOL_A2,
        },
      ]),
    ).toBe(none);
    // A principal whose read did NOT hit the cap and holds no context gets the
    // ordinary empty list: the 404 tells a caller only about its OWN read
    // (the actor comes from the verified token, never a parameter).
    await expect(build().svc.listContexts(request(ADMIN))).resolves.toEqual({
      items: [],
      complete: true,
      next_cursor: null,
    });
  });

  it('BP-ACCOUNT-MULTITENANT-001: an impersonated request never reads the subject grants', async () => {
    const { db, svc } = build();
    seedGrant(db, { principal_id: ADMIN, organization_id: SCHOOL_A });
    await expect(
      svc.listContexts(request(ADMIN, TENANT_A, { actorSub: OUTSIDER })),
    ).resolves.toEqual({
      items: [],
      complete: true,
      next_cursor: null,
    });
    expect(db.access_grants.findMany).not.toHaveBeenCalled();
  });
});
