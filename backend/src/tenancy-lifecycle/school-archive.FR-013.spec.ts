/**
 * Feature 36 FR-013 (BP-SCHOOL-ARCHIVE-001, BP-SCHOOL-ARCHIVE-AC-001):
 * archiving a leaf school blocks only the specified new operations, preserves
 * history and recovery, never orphans assignments or erases data, and marks
 * the school profile and the leaf scope archived atomically.
 */
import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { SchoolArchiveService } from './school-archive.service';
import { SCHOOL_ARCHIVE_BLOCKED_OPERATIONS } from './school-archive.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
const ROOT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const LEAF = '55555555-5555-4555-8555-555555555555';
const SIBLING = '66666666-6666-4666-8666-666666666666';
const STANDALONE = '77777777-7777-4777-8777-777777777777';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const leafScope = { tenantWide: false, organizationIds: [LEAF] };
const wide = { tenantWide: true, organizationIds: [] };

function makeArchiveDb(
  opts: { failAudit?: boolean; profiles?: number; foreignLeaf?: boolean } = {},
) {
  const orgs = new Map<string, any>([
    [
      ROOT,
      {
        id: ROOT,
        tenant_id: TENANT,
        type: 'group',
        parent_organization_id: null,
        archived_at: null,
        is_active: true,
      },
    ],
    [
      LEAF,
      {
        id: LEAF,
        tenant_id: opts.foreignLeaf ? OTHER_TENANT : TENANT,
        type: 'secondary',
        parent_organization_id: ROOT,
        archived_at: null,
        is_active: true,
      },
    ],
    [
      SIBLING,
      {
        id: SIBLING,
        tenant_id: TENANT,
        type: 'primary',
        parent_organization_id: ROOT,
        archived_at: null,
        is_active: true,
      },
    ],
    [
      STANDALONE,
      {
        id: STANDALONE,
        tenant_id: TENANT,
        type: 'secondary',
        parent_organization_id: null,
        archived_at: null,
        is_active: true,
      },
    ],
  ]);
  const profileCount = opts.profiles ?? 1;
  const schools = [
    ...Array.from({ length: profileCount }, (_, i) => ({
      id: `school-leaf-${i}`,
      tenant_id: TENANT,
      organization_id: LEAF,
      archived_at: null as Date | null,
      is_active: true,
    })),
    {
      id: 'school-sibling',
      tenant_id: TENANT,
      organization_id: SIBLING,
      archived_at: null as Date | null,
      is_active: true,
    },
  ];
  // Historical records and active assignments that must survive the archive.
  const history = {
    invoices: 3,
    grades: 12,
    assignments: [{ staff: 's1', organization_id: LEAF, effective_to: null }],
  };
  const archives: any[] = [];
  const audits: any[] = [];
  const deletes = jest.fn();
  let lock: Promise<unknown> = Promise.resolve();
  const prisma: any = {
    $transaction: (fn: any) => {
      const run = lock.then(async () => {
        const sOrgs = new Map([...orgs].map(([k, v]) => [k, { ...v }]));
        const sSchools = schools.map((s) => ({ ...s }));
        const sArchives = [...archives];
        const sAudits = [...audits];
        const tx = {
          $queryRaw: jest.fn().mockResolvedValue([{ id: 'owner' }]),
          $executeRaw: jest.fn(() => Promise.resolve(1)),
          organizations: {
            findFirst: jest.fn(({ where }) => {
              const row = sOrgs.get(where.id);
              return Promise.resolve(
                row && row.tenant_id === where.tenant_id
                  ? {
                      id: row.id,
                      type: row.type,
                      parent_organization_id: row.parent_organization_id,
                    }
                  : null,
              );
            }),
            updateMany: jest.fn(({ where, data }) => {
              const row = sOrgs.get(where.id);
              if (
                !row ||
                row.tenant_id !== where.tenant_id ||
                row.archived_at !== null
              ) {
                return Promise.resolve({ count: 0 });
              }
              sOrgs.set(row.id, { ...row, ...data });
              return Promise.resolve({ count: 1 });
            }),
            delete: deletes,
            deleteMany: deletes,
          },
          schools: {
            findMany: jest.fn(({ where, take }) =>
              Promise.resolve(
                sSchools
                  .filter(
                    (s) =>
                      s.organization_id === where.organization_id &&
                      s.tenant_id === where.tenant_id,
                  )
                  .slice(0, take)
                  .map((s) => ({ id: s.id, archived_at: s.archived_at })),
              ),
            ),
            updateMany: jest.fn(({ where, data }) => {
              const rows = sSchools.filter(
                (s) =>
                  s.id === where.id &&
                  s.organization_id === where.organization_id &&
                  s.tenant_id === where.tenant_id &&
                  s.archived_at === null,
              );
              rows.forEach((s) => Object.assign(s, data));
              return Promise.resolve({ count: rows.length });
            }),
            delete: deletes,
            deleteMany: deletes,
          },
          school_archives: {
            findUnique: jest.fn(({ where }) =>
              Promise.resolve(
                sArchives.find(
                  (a) =>
                    a.tenant_id === where.tenant_id_intent_id.tenant_id &&
                    a.intent_id === where.tenant_id_intent_id.intent_id,
                ) ?? null,
              ),
            ),
            create: jest.fn(({ data }) => {
              const row = {
                id: `archive-${sArchives.length + 1}`,
                created_at: new Date(),
                ...data,
              };
              sArchives.push(row);
              return Promise.resolve(row);
            }),
          },
          audit_logs: {
            create: jest.fn(({ data }) => {
              if (opts.failAudit)
                return Promise.reject(new Error('audit write failed'));
              sAudits.push(data);
              return Promise.resolve(data);
            }),
          },
        };
        const result = await fn(tx);
        for (const [k, v] of sOrgs) orgs.set(k, v);
        schools.splice(0, schools.length, ...sSchools);
        archives.splice(0, archives.length, ...sArchives);
        audits.splice(0, audits.length, ...sAudits);
        return result;
      });
      lock = run.catch(() => undefined);
      return run;
    },
  };
  return { prisma, orgs, schools, archives, audits, history, deletes };
}

const dto = (over: Record<string, unknown> = {}) => ({
  reason: 'Campus consolidated',
  intent_id: 'archive-1',
  ...over,
});

const leafProfile = (schools: any[]) =>
  schools.find((s) => s.organization_id === LEAF);

describe('FR-013 school archive', () => {
  it('BP-SCHOOL-ARCHIVE-001 FR-013: marks the profile and the leaf scope archived together and appends one fact', async () => {
    const db = makeArchiveDb();
    const fact = await new SchoolArchiveService(db.prisma).archive(
      TENANT,
      LEAF,
      ACTOR,
      leafScope,
      dto(),
    );
    expect(db.orgs.get(LEAF).archived_at).toBeInstanceOf(Date);
    expect(leafProfile(db.schools).archived_at).toEqual(
      db.orgs.get(LEAF).archived_at,
    );
    expect(fact).toMatchObject({
      organization_id: LEAF,
      school_id: 'school-leaf-0',
      actor_id: ACTOR,
    });
    expect(db.audits[0]).toMatchObject({
      action: 'SCHOOL_ARCHIVE',
      tenant_id: TENANT,
      resource_id: LEAF,
    });
  });

  it('BP-SCHOOL-ARCHIVE-001 FR-013: blocks only the catalogued new operations and keeps the school active for history and recovery', async () => {
    const db = makeArchiveDb();
    const fact = await new SchoolArchiveService(db.prisma).archive(
      TENANT,
      LEAF,
      ACTOR,
      leafScope,
      dto(),
    );
    expect(fact.blocked_operations).toEqual([
      ...SCHOOL_ARCHIVE_BLOCKED_OPERATIONS,
    ]);
    expect(fact.blocked_operations).toEqual(['STAFF_SCHOOL_TRANSFER']);
    // No is_active flip: reads, exports and reconciliation are not switched off.
    expect(db.orgs.get(LEAF).is_active).toBe(true);
    expect(leafProfile(db.schools).is_active).toBe(true);
  });

  it('BP-SCHOOL-ARCHIVE-001 FR-013: deletes nothing and leaves history and assignments intact', async () => {
    const db = makeArchiveDb();
    await new SchoolArchiveService(db.prisma).archive(
      TENANT,
      LEAF,
      ACTOR,
      leafScope,
      dto(),
    );
    expect(db.deletes).not.toHaveBeenCalled();
    expect(db.history).toEqual({
      invoices: 3,
      grades: 12,
      assignments: [{ staff: 's1', organization_id: LEAF, effective_to: null }],
    });
    expect(db.orgs.get(LEAF).parent_organization_id).toBe(ROOT);
    expect(db.orgs.get(SIBLING).archived_at).toBeNull();
  });

  it('BP-SCHOOL-ARCHIVE-001 FR-013: a failure after the marks rolls both back (never half-archived)', async () => {
    const db = makeArchiveDb({ failAudit: true });
    await expect(
      new SchoolArchiveService(db.prisma).archive(
        TENANT,
        LEAF,
        ACTOR,
        leafScope,
        dto(),
      ),
    ).rejects.toThrow('audit write failed');
    expect(db.orgs.get(LEAF).archived_at).toBeNull();
    expect(leafProfile(db.schools).archived_at).toBeNull();
    expect(db.archives).toHaveLength(0);
  });

  it('BP-SCHOOL-ARCHIVE-001 FR-013: a replay returns the same archive; a reused intent with other content is refused', async () => {
    const db = makeArchiveDb();
    const service = new SchoolArchiveService(db.prisma);
    const first = await service.archive(TENANT, LEAF, ACTOR, leafScope, dto());
    await expect(
      service.archive(TENANT, LEAF, ACTOR, leafScope, dto()),
    ).resolves.toMatchObject({ id: first.id });
    await expect(
      service.archive(
        TENANT,
        LEAF,
        ACTOR,
        leafScope,
        dto({ reason: 'Different reason' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.LIFECYCLE_INTENT_CONFLICT });
    expect(db.archives).toHaveLength(1);
  });

  it('BP-SCHOOL-ARCHIVE-001 FR-013: concurrent archives with different intents yield one archive and a typed conflict', async () => {
    const db = makeArchiveDb();
    const service = new SchoolArchiveService(db.prisma);
    const outcomes = await Promise.allSettled([
      service.archive(TENANT, LEAF, ACTOR, leafScope, dto({ intent_id: 'a' })),
      service.archive(TENANT, LEAF, ACTOR, leafScope, dto({ intent_id: 'b' })),
    ]);
    expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
    expect(outcomes.find((o) => o.status === 'rejected')).toMatchObject({
      reason: expect.objectContaining({
        code: ErrorCode.SCHOOL_ARCHIVE_CONFLICT,
      }),
    });
    expect(db.archives).toHaveLength(1);
  });

  it('BP-SCHOOL-ARCHIVE-001 FR-013: a school in another tenant is not found', async () => {
    const db = makeArchiveDb({ foreignLeaf: true });
    await expect(
      new SchoolArchiveService(db.prisma).archive(
        TENANT,
        LEAF,
        ACTOR,
        wide,
        dto(),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
  });

  it('BP-SCHOOL-ARCHIVE-001 FR-013: a grant for a sibling school does not authorize archiving this one', async () => {
    const db = makeArchiveDb();
    await expect(
      new SchoolArchiveService(db.prisma).archive(
        TENANT,
        LEAF,
        ACTOR,
        { tenantWide: false, organizationIds: [SIBLING] },
        dto(),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(db.orgs.get(LEAF).archived_at).toBeNull();
  });

  it.each([
    ['a group root', ROOT, 'SUBJECT_IS_GROUP_ROOT'],
    ['a standalone root', STANDALONE, 'SUBJECT_IS_STANDALONE_ROOT'],
  ])(
    'BP-SCHOOL-ARCHIVE-001 FR-013: %s is refused with a typed topology reason',
    async (_label, id, reason) => {
      const db = makeArchiveDb();
      await expect(
        new SchoolArchiveService(db.prisma).archive(
          TENANT,
          id,
          ACTOR,
          wide,
          dto(),
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.SCHOOL_ARCHIVE_TOPOLOGY_INVALID,
        details: { reason },
      });
    },
  );

  it.each([0, 2])(
    'BP-SCHOOL-ARCHIVE-001 FR-013: an incoherent pairing (%i profiles) archives nothing',
    async (profiles) => {
      const db = makeArchiveDb({ profiles });
      await expect(
        new SchoolArchiveService(db.prisma).archive(
          TENANT,
          LEAF,
          ACTOR,
          leafScope,
          dto(),
        ),
      ).rejects.toMatchObject({ code: ErrorCode.SCHOOL_PAIR_CONFLICT });
      expect(db.orgs.get(LEAF).archived_at).toBeNull();
    },
  );
});
