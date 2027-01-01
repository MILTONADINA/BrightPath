import {
  liveOperatorGrantRead,
  liveSchoolRoleGrantRead,
  principalHoldsMfaRequiredRole,
} from './role-grant.resolver';
import { liveSchoolGrantRows } from './school-capability-grants.helper';
import { LIVE_GRANT_PAGE_BUDGET } from './live-grant-pages.helper';

/**
 * Row 87b (INV-TRUTH-004): the 200-row cap of a grant read must count LIVE
 * rows. Revoked rows sort by id like any other, so 200 revoked grants that
 * sort first must not hide a live grant that sorts after them.
 */
const CAP = 200;
const T1 = '00000000-0000-4000-8000-0000000000a1';
const T2 = '00000000-0000-4000-8000-0000000000a2';
const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
const USER = '00000000-0000-4000-8000-0000000000c1';
const NOW = new Date('2026-11-29T12:00:00.000Z');
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

interface GrantRow {
  id: string;
  tenant_id: string | null;
  organization_id: string | null;
  principal_id: string;
  role: string;
  scope_kind: 'SCHOOL' | 'PLATFORM';
}

type Where = Record<string, unknown> & { id?: { gt?: string } };

function world(grants: GrantRow[], revokedIds: Set<string>) {
  const matches = (row: GrantRow, where: Where) => {
    const r: Record<string, unknown> = { ...row };
    for (const key of [
      'tenant_id',
      'organization_id',
      'scope_kind',
      'principal_id',
    ]) {
      if (key in where && r[key] !== where[key]) return false;
    }
    const role = where.role as string | { in: string[] } | undefined;
    if (typeof role === 'string' && row.role !== role) return false;
    if (role && typeof role === 'object' && !role.in.includes(row.role)) {
      return false;
    }
    return where.id?.gt === undefined || row.id > where.id.gt;
  };
  const grantReads: Where[] = [];
  const revocationReads: Where[] = [];
  const revocations = (kind: 'tenant' | 'platform') => ({
    findMany: jest.fn(
      async ({ where, take }: { where: Where; take: number }) => {
        revocationReads.push({ kind, ...where });
        const ids = (where.grant_id as { in: string[] }).in;
        return ids
          .filter((g) => revokedIds.has(g))
          .slice(0, take)
          .map((grant_id) => ({ grant_id }));
      },
    ),
  });
  const client = {
    access_grants: {
      findMany: jest.fn(
        async ({ where, take }: { where: Where; take: number }) => {
          grantReads.push(where);
          return grants
            .filter((g) => matches(g, where))
            .sort((a, b) => a.id.localeCompare(b.id))
            .slice(0, take);
        },
      ),
    },
    access_grant_revocations: revocations('tenant'),
    platform_grant_revocations: revocations('platform'),
    profiles: {
      findMany: jest.fn(async ({ where }: { where: Where }) =>
        ((where.id as { in: string[] }).in ?? []).map((pid) => ({
          id: pid,
          status: 'active',
          archived_at: null,
        })),
      ),
    },
    organizations: {
      findMany: jest.fn(async ({ where }: { where: Where }) =>
        ((where.id as { in: string[] }).in ?? []).map((oid) => ({
          id: oid,
          type: 'school',
          is_active: true,
          archived_at: null,
        })),
      ),
    },
  };
  return {
    client: client as never,
    grantReads,
    revocationReads,
  };
}

const schoolGrant = (n: number, role = 'school_administrator'): GrantRow => ({
  id: id(n),
  tenant_id: T1,
  organization_id: SCHOOL,
  principal_id: USER,
  role,
  scope_kind: 'SCHOOL',
});
const operatorGrant = (n: number): GrantRow => ({
  id: id(n),
  tenant_id: null,
  organization_id: null,
  principal_id: `00000000-0000-4000-8000-${String(900000 + n).padStart(12, '0')}`,
  role: 'platform_operator',
  scope_kind: 'PLATFORM',
});
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe('row 87b: a grant read cap counts live rows, not revoked ones', () => {
  describe('liveSchoolRoleGrantRead', () => {
    it('200 revoked grants that sort first do not hide a live grant', async () => {
      const revoked = range(1, CAP);
      const w = world(
        [...revoked, CAP + 1].map((n) => schoolGrant(n)),
        new Set(revoked.map(id)),
      );
      const read = await liveSchoolRoleGrantRead(w.client, {
        tenantId: T1,
        organizationId: SCHOOL,
        roles: ['school_administrator'],
        now: NOW,
      });
      expect(read.rows.map((r) => r.id)).toEqual([id(CAP + 1)]);
      expect(read.complete).toBe(true);
    });

    it('keeps the tenant and school predicate on every page it reads', async () => {
      const revoked = range(1, CAP);
      const w = world(
        [...revoked, CAP + 1].map((n) => schoolGrant(n)),
        new Set(revoked.map(id)),
      );
      await liveSchoolRoleGrantRead(w.client, {
        tenantId: T1,
        organizationId: SCHOOL,
        roles: ['school_administrator'],
        now: NOW,
      });
      expect(w.grantReads.length).toBeGreaterThan(1);
      for (const where of w.grantReads) {
        expect(where).toMatchObject({
          tenant_id: T1,
          organization_id: SCHOOL,
          scope_kind: 'SCHOOL',
        });
      }
      for (const where of w.revocationReads) {
        expect(where).toMatchObject({ tenant_id: T1 });
      }
    });

    it("never reads another tenant's grant", async () => {
      const foreign = { ...schoolGrant(5), tenant_id: T2 };
      const w = world([foreign], new Set());
      const read = await liveSchoolRoleGrantRead(w.client, {
        tenantId: T1,
        organizationId: SCHOOL,
        roles: ['school_administrator'],
        now: NOW,
      });
      expect(read.rows).toEqual([]);
    });

    it('200 live grants are still an incomplete read (the cap holds)', async () => {
      const w = world(
        range(1, CAP).map((n) => schoolGrant(n)),
        new Set(),
      );
      const read = await liveSchoolRoleGrantRead(w.client, {
        tenantId: T1,
        organizationId: SCHOOL,
        roles: ['school_administrator'],
        now: NOW,
      });
      expect(read.rows).toHaveLength(CAP);
      expect(read.complete).toBe(false);
    });

    it('revoked rows beyond the page budget leave the read incomplete', async () => {
      const revoked = range(1, CAP * LIVE_GRANT_PAGE_BUDGET + 1);
      const w = world(
        revoked.map((n) => schoolGrant(n)),
        new Set(revoked.map(id)),
      );
      const read = await liveSchoolRoleGrantRead(w.client, {
        tenantId: T1,
        organizationId: SCHOOL,
        roles: ['school_administrator'],
        now: NOW,
      });
      expect(read.complete).toBe(false);
      expect(w.grantReads).toHaveLength(LIVE_GRANT_PAGE_BUDGET);
    });
  });

  describe('liveOperatorGrantRead (the last-operator and bootstrap decisions)', () => {
    it('200 revoked operator grants do not read as "no live operator"', async () => {
      const revoked = range(1, CAP);
      const w = world(
        [...revoked, CAP + 1].map(operatorGrant),
        new Set(revoked.map(id)),
      );
      const read = await liveOperatorGrantRead(w.client, NOW);
      expect(read.rows.map((r) => r.id)).toEqual([id(CAP + 1)]);
      expect(read.complete).toBe(true);
    });
  });

  describe('principalHoldsMfaRequiredRole', () => {
    it('200 revoked administrator grants then one live grant: MFA required', async () => {
      const revoked = range(1, CAP);
      const w = world(
        [...revoked, CAP + 1].map((n) => schoolGrant(n)),
        new Set(revoked.map(id)),
      );
      await expect(
        principalHoldsMfaRequiredRole(w.client, T1, USER, NOW),
      ).resolves.toBe(true);
    });

    it('200 revoked administrator grants and no live one: not required, and decided from a complete read', async () => {
      const revoked = range(1, CAP);
      const w = world(
        revoked.map((n) => schoolGrant(n)),
        new Set(revoked.map(id)),
      );
      await expect(
        principalHoldsMfaRequiredRole(w.client, T1, USER, NOW),
      ).resolves.toBe(false);
    });

    it('an unfinished read (page budget spent) still requires MFA', async () => {
      const revoked = range(1, CAP * LIVE_GRANT_PAGE_BUDGET + 1);
      const w = world(
        revoked.map((n) => schoolGrant(n)),
        new Set(revoked.map(id)),
      );
      await expect(
        principalHoldsMfaRequiredRole(w.client, T1, USER, NOW),
      ).resolves.toBe(true);
    });
  });

  describe('liveSchoolGrantRows (school capability grants)', () => {
    it('200 revoked grants that sort first do not hide a live grant', async () => {
      const revoked = range(1, CAP);
      const w = world(
        [...revoked, CAP + 1].map((n) => schoolGrant(n)),
        new Set(revoked.map(id)),
      );
      const read = await liveSchoolGrantRows(w.client, {
        tenantId: T1,
        principalId: USER,
        roles: ['school_administrator'],
        now: NOW,
      });
      expect(read.rows).toEqual([
        {
          organizationId: SCHOOL,
          role: 'school_administrator',
          requiresFactor: true,
        },
      ]);
      expect(read.complete).toBe(true);
    });
  });
});
