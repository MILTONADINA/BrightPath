/**
 * Feature 36 FR-014 (BP-SCHOOL-CREATE-001, BP-SCHOOL-CREATE-AC-001): a school
 * is created as one transaction pairing its leaf organization with exactly one
 * school profile under the authorized group root; a failed profile insert
 * leaves no leaf; concurrent or retried requests create exactly one pair;
 * cross-tenant parent, swapped subject and partial owner authorization are
 * refused; the original actor recovers the same operation by intent.
 */
import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { SchoolCreateService } from './school-create.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
const ROOT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const FOREIGN_ROOT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const SIBLING = '55555555-5555-4555-8555-555555555555';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const OTHER_ACTOR = '33333333-3333-4333-8333-333333333333';
const ownerScope = { tenantWide: false, organizationIds: [ROOT] };

function makeCreateDb(opts: { failProfile?: boolean } = {}) {
  const orgs = new Map<string, any>([
    [
      ROOT,
      {
        id: ROOT,
        tenant_id: TENANT,
        type: 'group',
        parent_organization_id: null,
      },
    ],
    [
      SIBLING,
      {
        id: SIBLING,
        tenant_id: TENANT,
        type: 'secondary',
        parent_organization_id: ROOT,
      },
    ],
    [
      FOREIGN_ROOT,
      {
        id: FOREIGN_ROOT,
        tenant_id: OTHER_TENANT,
        type: 'group',
        parent_organization_id: null,
      },
    ],
  ]);
  const schools: any[] = [];
  const creations: any[] = [];
  const audits: any[] = [];
  let seq = 0;
  // A promise chain stands in for the advisory lock: one contender at a time.
  let lock: Promise<unknown> = Promise.resolve();
  const prisma: any = {
    $transaction: (fn: any) => {
      const run = lock.then(async () => {
        const sOrgs = new Map([...orgs].map(([k, v]) => [k, { ...v }]));
        const sSchools = [...schools];
        const sCreations = [...creations];
        const sAudits = [...audits];
        const tx = {
          $queryRaw: jest.fn().mockResolvedValue([{ id: 'owner' }]),
          $executeRaw: jest.fn(() => Promise.resolve(1)),
          organizations: {
            findFirst: jest.fn(({ where }) => {
              const row = sOrgs.get(where.id);
              return Promise.resolve(
                row && row.tenant_id === where.tenant_id ? { ...row } : null,
              );
            }),
            create: jest.fn(({ data }) => {
              const row = { id: `org-${++seq}`, ...data };
              sOrgs.set(row.id, row);
              return Promise.resolve({ id: row.id });
            }),
          },
          schools: {
            create: jest.fn(({ data }) => {
              if (opts.failProfile)
                return Promise.reject(new Error('profile insert failed'));
              const row = { id: `school-${++seq}`, ...data };
              sSchools.push(row);
              return Promise.resolve({ id: row.id });
            }),
          },
          school_creations: {
            findUnique: jest.fn(({ where }) =>
              Promise.resolve(
                sCreations.find(
                  (c) =>
                    c.tenant_id === where.tenant_id_intent_id.tenant_id &&
                    c.intent_id === where.tenant_id_intent_id.intent_id,
                ) ?? null,
              ),
            ),
            create: jest.fn(({ data }) => {
              const row = {
                id: `creation-${++seq}`,
                created_at: new Date(),
                ...data,
              };
              sCreations.push(row);
              return Promise.resolve(row);
            }),
          },
          audit_logs: {
            create: jest.fn(({ data }) => {
              sAudits.push(data);
              return Promise.resolve(data);
            }),
          },
        };
        const result = await fn(tx);
        for (const [k, v] of sOrgs) orgs.set(k, v);
        schools.splice(0, schools.length, ...sSchools);
        creations.splice(0, creations.length, ...sCreations);
        audits.splice(0, audits.length, ...sAudits);
        return result;
      });
      lock = run.catch(() => undefined);
      return run;
    },
  };
  return { prisma, orgs, schools, creations, audits };
}

const dto = (over: Record<string, unknown> = {}) => ({
  group_root_id: ROOT,
  display_name: 'Hillside Primary',
  school_type: 'primary' as const,
  intent_id: 'create-1',
  ...over,
});

const leaves = (orgs: Map<string, any>) =>
  [...orgs.values()].filter(
    (o) => o.parent_organization_id === ROOT && o.id !== SIBLING,
  );

describe('FR-014 atomic school leaf/profile create', () => {
  it('BP-SCHOOL-CREATE-001 FR-014: creates one leaf and exactly one profile in the same tenant under the group root', async () => {
    const db = makeCreateDb();
    const created = await new SchoolCreateService(db.prisma).create(
      TENANT,
      ACTOR,
      ownerScope,
      dto(),
    );
    const [leaf] = leaves(db.orgs);
    // ADR-006 / feature 62 SC-003: the leaf's authorization type is school; the
    // school level lives on the profile.
    expect(leaf).toMatchObject({
      tenant_id: TENANT,
      parent_organization_id: ROOT,
      type: 'school',
    });
    expect(db.schools).toEqual([
      expect.objectContaining({
        organization_id: leaf.id,
        tenant_id: TENANT,
        type: 'primary',
      }),
    ]);
    expect(created).toMatchObject({
      organization_id: leaf.id,
      school_id: db.schools[0].id,
      group_root_id: ROOT,
    });
    expect(db.audits[0]).toMatchObject({
      action: 'SCHOOL_CREATE',
      tenant_id: TENANT,
      resource_id: leaf.id,
    });
  });

  it('BP-SCHOOL-CREATE-001 FR-014: a failed profile insert leaves no leaf organization, fact or audit', async () => {
    const db = makeCreateDb({ failProfile: true });
    await expect(
      new SchoolCreateService(db.prisma).create(
        TENANT,
        ACTOR,
        ownerScope,
        dto(),
      ),
    ).rejects.toThrow('profile insert failed');
    expect(leaves(db.orgs)).toHaveLength(0);
    expect(db.schools).toHaveLength(0);
    expect(db.creations).toHaveLength(0);
    expect(db.audits).toHaveLength(0);
  });

  it('BP-SCHOOL-CREATE-001 FR-014: concurrent and retried requests with one intent create exactly one pair', async () => {
    const db = makeCreateDb();
    const service = new SchoolCreateService(db.prisma);
    const results = await Promise.all([
      service.create(TENANT, ACTOR, ownerScope, dto()),
      service.create(TENANT, ACTOR, ownerScope, dto()),
    ]);
    const retry = await service.create(TENANT, ACTOR, ownerScope, dto());
    expect(leaves(db.orgs)).toHaveLength(1);
    expect(db.schools).toHaveLength(1);
    expect(new Set([...results, retry].map((r) => r.id)).size).toBe(1);
  });

  it('BP-SCHOOL-CREATE-001 FR-014: a cross-tenant parent is not found, even for a tenant-wide actor', async () => {
    const db = makeCreateDb();
    await expect(
      new SchoolCreateService(db.prisma).create(
        TENANT,
        ACTOR,
        { tenantWide: true, organizationIds: [] },
        dto({ group_root_id: FOREIGN_ROOT }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(db.schools).toHaveLength(0);
  });

  it('BP-SCHOOL-CREATE-001 FR-014: a leaf school is never a parent (no nesting by implication)', async () => {
    const db = makeCreateDb();
    await expect(
      new SchoolCreateService(db.prisma).create(
        TENANT,
        ACTOR,
        { tenantWide: true, organizationIds: [] },
        dto({ group_root_id: SIBLING }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SCHOOL_CREATE_PARENT_INVALID });
  });

  it('BP-SCHOOL-CREATE-001 FR-014: partial owner authorization (a sibling-school grant only) is refused', async () => {
    const db = makeCreateDb();
    await expect(
      new SchoolCreateService(db.prisma).create(
        TENANT,
        ACTOR,
        { tenantWide: false, organizationIds: [SIBLING] },
        dto(),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(leaves(db.orgs)).toHaveLength(0);
  });

  it('BP-SCHOOL-CREATE-001 FR-014: the same intent with a swapped subject is refused, not recovered', async () => {
    const db = makeCreateDb();
    const service = new SchoolCreateService(db.prisma);
    await service.create(TENANT, ACTOR, ownerScope, dto());
    await expect(
      service.create(
        TENANT,
        ACTOR,
        ownerScope,
        dto({ display_name: 'Another School' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.LIFECYCLE_INTENT_CONFLICT });
    expect(db.schools).toHaveLength(1);
  });

  it('BP-SCHOOL-CREATE-001 FR-014: only the original actor recovers the creation by intent', async () => {
    const db = makeCreateDb();
    const service = new SchoolCreateService(db.prisma);
    const first = await service.create(TENANT, ACTOR, ownerScope, dto());
    await expect(
      service.create(TENANT, ACTOR, ownerScope, dto()),
    ).resolves.toMatchObject({ id: first.id });
    await expect(
      service.create(TENANT, OTHER_ACTOR, ownerScope, dto()),
    ).rejects.toMatchObject({ code: ErrorCode.LIFECYCLE_INTENT_CONFLICT });
  });

  it('BP-SCHOOL-CREATE-001 FR-014: refuses without a resolved authorization scope', async () => {
    const db = makeCreateDb();
    await expect(
      new SchoolCreateService(db.prisma).create(
        TENANT,
        ACTOR,
        undefined,
        dto(),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
  });
});
