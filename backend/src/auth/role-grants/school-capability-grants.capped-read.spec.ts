import {
  grantSchools,
  liveSchoolGrantRows,
  schoolCapabilityGrants,
} from './school-capability-grants.helper';
import {
  ADMIN,
  grantStoreFake,
  SCHOOL_A,
  SCHOOL_A2,
  seedGrant,
  TENANT_A,
  type GrantStoreFake,
} from './role-grants.spec-helper';

/**
 * INV-VERIFY-013 sweep of the capped grant read. liveSchoolGrantRows reads at
 * most 200 grant rows ordered by id and filters revocations AFTER the cap, so
 * a read that hit the cap returns true rows that are not the principal's
 * complete set. The expanded-grant answer (schoolCapabilityGrants) carries no
 * completeness flag, and its callers make set decisions from it: "exactly one
 * leaf school" (finance adjustments admission, legacy settlement delegation,
 * payment status correction), the guard's request organization scope and the
 * one-school attendance scope. An incomplete read therefore answers no grant.
 */
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/**
 * 200 LIVE grants at school A, then a live grant at school A2: the cap is
 * reached by live rows, so school A2 is unseen (row 87b: revoked rows no
 * longer count toward the cap, see revokedWorld).
 */
function cappedWorld(): GrantStoreFake {
  const db = grantStoreFake();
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
  });
  return db;
}

/** 199 revoked grants at school A, then live grants at schools A and A2. */
function revokedWorld(): GrantStoreFake {
  const db = grantStoreFake();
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
  });
  return db;
}

describe('INV-VERIFY-013: a grant read that hit its row cap answers no set', () => {
  it('the capped read itself reports incomplete and sees only school A', async () => {
    const read = await liveSchoolGrantRows(cappedWorld() as never, {
      tenantId: TENANT_A,
      principalId: ADMIN,
      roles: ['school_administrator'],
    });
    expect(read.complete).toBe(false);
    expect(new Set(read.rows.map((r) => r.organizationId))).toEqual(
      new Set([SCHOOL_A]),
    );
  });

  it('199 revoked rows then live grants at two schools: the read is complete and lists both (row 87b)', async () => {
    const read = await liveSchoolGrantRows(revokedWorld() as never, {
      tenantId: TENANT_A,
      principalId: ADMIN,
      roles: ['school_administrator'],
    });
    expect(read.complete).toBe(true);
    expect(read.rows.map((r) => r.organizationId)).toEqual([
      SCHOOL_A,
      SCHOOL_A2,
    ]);
  });

  it('schoolCapabilityGrants never answers "exactly one school" from a capped read', async () => {
    const grants = await schoolCapabilityGrants(cappedWorld() as never, {
      tenantId: TENANT_A,
      principalId: ADMIN,
      capabilities: ['BP-GRANT-ISSUE-001'],
    });
    expect(grantSchools(grants)).toEqual([]);
  });

  it('a complete read still answers every live school', async () => {
    const db = grantStoreFake();
    seedGrant(db, { principal_id: ADMIN, organization_id: SCHOOL_A });
    seedGrant(db, { principal_id: ADMIN, organization_id: SCHOOL_A2 });
    const grants = await schoolCapabilityGrants(db as never, {
      tenantId: TENANT_A,
      principalId: ADMIN,
      capabilities: ['BP-GRANT-ISSUE-001'],
    });
    expect(grantSchools(grants)).toEqual([SCHOOL_A, SCHOOL_A2].sort());
  });
});
