import { renameSchoolVersioned } from './organization-school-name.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * In-memory stand-in for the school tables the helper reads and writes. The
 * `FOR UPDATE` lock is modelled as a mutex around each transaction, which is
 * the serialization the real row lock provides. Real-PostgreSQL proof of the
 * same predicates is the migration's integration suite, not this file.
 */
interface Row {
  id: string;
  tenant_id: string;
  organization_id: string;
  name: string;
}
interface Version {
  tenant_id: string;
  organization_id: string;
  school_id: string;
  version: number;
  display_name: string;
  intent_id: string;
  actor_id: string | null;
}

function makeFake(seed: { schools: Row[]; versions: Version[] }) {
  const schools = seed.schools.map((r) => ({ ...r }));
  const organizations = schools.map((r) => ({
    id: r.organization_id,
    tenant_id: r.tenant_id,
    name: r.name,
  }));
  const versions = seed.versions.map((v) => ({ ...v }));
  const writes = { schools: 0, organizations: 0, versions: 0 };
  let lock: Promise<void> = Promise.resolve();

  const tx = {
    schools: {
      findFirst: ({ where }: { where: Partial<Row> }) =>
        Promise.resolve(
          schools.find(
            (r) =>
              (where.organization_id === undefined ||
                r.organization_id === where.organization_id) &&
              (where.tenant_id === undefined ||
                r.tenant_id === where.tenant_id),
          ) ?? null,
        ),
      updateMany: ({
        where,
        data,
      }: {
        where: Partial<Row>;
        data: { name: string };
      }) => {
        writes.schools += 1;
        for (const r of schools) {
          if (r.id === where.id && r.tenant_id === where.tenant_id)
            r.name = data.name;
        }
        return Promise.resolve({ count: 1 });
      },
    },
    organizations: {
      updateMany: ({
        where,
        data,
      }: {
        where: { id: string; tenant_id: string };
        data: { name: string };
      }) => {
        writes.organizations += 1;
        for (const o of organizations) {
          if (o.id === where.id && o.tenant_id === where.tenant_id)
            o.name = data.name;
        }
        return Promise.resolve({ count: 1 });
      },
    },
    school_name_versions: {
      findFirst: ({
        where,
        orderBy,
      }: {
        where: Partial<Version> & { tenant_id: string; school_id: string };
        orderBy?: { version: 'desc' };
      }) => {
        let matches = versions.filter(
          (v) =>
            v.tenant_id === where.tenant_id &&
            v.school_id === where.school_id &&
            (where.intent_id === undefined || v.intent_id === where.intent_id),
        );
        if (orderBy)
          matches = [...matches].sort((a, b) => b.version - a.version);
        return Promise.resolve(matches[0] ?? null);
      },
      create: ({ data }: { data: Version }) => {
        writes.versions += 1;
        if (
          versions.some(
            (v) =>
              v.school_id === data.school_id &&
              (v.version === data.version || v.intent_id === data.intent_id),
          )
        ) {
          return Promise.reject(new Error('unique violation'));
        }
        versions.push({ ...data });
        return Promise.resolve(data);
      },
    },
    $queryRaw: () => Promise.resolve([{ id: 'locked' }]),
  };

  const prisma: PrismaService = Object.assign(
    Object.create(PrismaService.prototype),
    {
      $transaction: async (fn: (t: typeof tx) => Promise<unknown>) => {
        const previous = lock;
        let release: () => void = () => undefined;
        lock = new Promise<void>((resolve) => {
          release = resolve;
        });
        await previous;
        try {
          // Work on a copy so a thrown conflict leaves no partial write behind.
          const snapshot = {
            schools: schools.map((r) => ({ ...r })),
            organizations: organizations.map((o) => ({ ...o })),
            versions: versions.map((v) => ({ ...v })),
          };
          try {
            return await fn(tx);
          } catch (err) {
            schools.splice(0, schools.length, ...snapshot.schools);
            organizations.splice(
              0,
              organizations.length,
              ...snapshot.organizations,
            );
            versions.splice(0, versions.length, ...snapshot.versions);
            throw err;
          }
        } finally {
          release();
        }
      },
    },
  );

  return {
    prisma,
    schools,
    organizations,
    versions,
    writes,
  };
}

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '22222222-2222-4222-8222-222222222222';
const LEAF = '33333333-3333-4333-8333-333333333333';
const SCHOOL = '44444444-4444-4444-8444-444444444444';

function seeded() {
  return makeFake({
    schools: [
      {
        id: SCHOOL,
        tenant_id: TENANT,
        organization_id: LEAF,
        name: 'Old Name',
      },
    ],
    versions: [
      {
        tenant_id: TENANT,
        organization_id: LEAF,
        school_id: SCHOOL,
        version: 1,
        display_name: 'Old Name',
        intent_id: 'backfill:' + SCHOOL,
        actor_id: null,
      },
    ],
  });
}

const base = {
  tenantId: TENANT,
  organizationId: LEAF,
  displayName: 'New Name',
  actorId: null,
};

describe('renameSchoolVersioned (feature-36 FR-016, BP-SCHOOL-RENAME-001)', () => {
  it('FR-016 appends version 2 at base_version 1 and mirrors the label without changing identity', async () => {
    const fake = seeded();
    const res = await renameSchoolVersioned(fake.prisma, {
      ...base,
      baseVersion: 1,
      intentId: 'rename-intent-0001',
    });
    expect(res).toEqual({ schoolId: SCHOOL, version: 2, replayed: false });
    expect(fake.versions).toHaveLength(2);
    expect(fake.versions[1]).toMatchObject({
      school_id: SCHOOL,
      organization_id: LEAF,
      version: 2,
      display_name: 'New Name',
    });
    expect(fake.schools[0]).toMatchObject({
      id: SCHOOL,
      organization_id: LEAF,
    });
    expect(fake.organizations[0].name).toBe('New Name');
  });

  it('FR-016 replay with the same intent returns the stored version and writes nothing', async () => {
    const fake = seeded();
    const first = await renameSchoolVersioned(fake.prisma, {
      ...base,
      baseVersion: 1,
      intentId: 'rename-intent-0002',
    });
    const writesAfterFirst = { ...fake.writes };
    const replay = await renameSchoolVersioned(fake.prisma, {
      ...base,
      baseVersion: 1,
      intentId: 'rename-intent-0002',
    });
    expect(replay).toEqual({ ...first, replayed: true });
    expect(fake.writes).toEqual(writesAfterFirst);
    expect(fake.versions).toHaveLength(2);
  });

  it('FR-016 same intent with a different name is a conflict and does not append', async () => {
    const fake = seeded();
    await renameSchoolVersioned(fake.prisma, {
      ...base,
      baseVersion: 1,
      intentId: 'rename-intent-0003',
    });
    await expect(
      renameSchoolVersioned(fake.prisma, {
        ...base,
        displayName: 'Other Name',
        baseVersion: 1,
        intentId: 'rename-intent-0003',
      }),
    ).rejects.toMatchObject({ code: 'SCHOOL.NAME.VERSION_CONFLICT' });
    expect(fake.versions).toHaveLength(2);
    expect(fake.organizations[0].name).toBe('New Name');
  });

  it('FR-016 a stale base_version is refused with a conflict and writes nothing', async () => {
    const fake = seeded();
    await expect(
      renameSchoolVersioned(fake.prisma, {
        ...base,
        baseVersion: 0,
        intentId: 'rename-intent-0004',
      }),
    ).rejects.toMatchObject({ code: 'SCHOOL.NAME.VERSION_CONFLICT' });
    expect(fake.versions).toHaveLength(1);
    expect(fake.writes.schools).toBe(0);
    expect(fake.writes.organizations).toBe(0);
  });

  it('FR-016 two concurrent renames at the same base: exactly one appends', async () => {
    const fake = seeded();
    const results = await Promise.allSettled([
      renameSchoolVersioned(fake.prisma, {
        ...base,
        displayName: 'Racer A',
        baseVersion: 1,
        intentId: 'rename-race-intent-a',
      }),
      renameSchoolVersioned(fake.prisma, {
        ...base,
        displayName: 'Racer B',
        baseVersion: 1,
        intentId: 'rename-race-intent-b',
      }),
    ]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(fake.versions.map((v) => v.version).sort()).toEqual([1, 2]);
  });

  it('FR-016 a school in another tenant resolves to null and writes nothing', async () => {
    const fake = seeded();
    const res = await renameSchoolVersioned(fake.prisma, {
      ...base,
      tenantId: OTHER_TENANT,
      baseVersion: 1,
      intentId: 'rename-intent-0005',
    });
    expect(res).toBeNull();
    expect(fake.versions).toHaveLength(1);
    expect(fake.writes.versions).toBe(0);
  });
});
