import { updateOwnerSchool } from './owner-school-provisioning.helper';
import { PrismaService } from '../prisma/prisma.service';

// BP-SCHOOL-RENAME-001 (FR-016). A rename through the owner school PATCH route
// appends a versioned display-name row; it never overwrites a name in place.
const TENANT = 'tenant-1';
const SCHOOL = 'school-1';
const LEAF = 'leaf-1';
const INTENT = 'rename-intent-0001';

interface VersionRow {
  version: number;
  display_name: string;
  intent_id: string;
  organization_id: string;
}

function setup() {
  const versions: VersionRow[] = [];
  const tx = {
    schools: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: SCHOOL, organization_id: LEAF }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      update: jest.fn(async (args: { data: object }) => ({
        id: SCHOOL,
        ...args.data,
      })),
    },
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: LEAF }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    school_name_versions: {
      findFirst: jest.fn(
        async (args: { where: { intent_id?: string }; orderBy?: unknown }) => {
          const matches = versions.filter(
            (v) =>
              args.where.intent_id === undefined ||
              v.intent_id === args.where.intent_id,
          );
          if (args.orderBy) {
            return (
              [...matches].sort((a, b) => b.version - a.version)[0] ?? null
            );
          }
          return matches[0] ?? null;
        },
      ),
      create: jest.fn(async (args: { data: VersionRow }) => {
        versions.push(args.data);
        return args.data;
      }),
    },
    $queryRaw: jest.fn().mockResolvedValue([]),
  };
  const prisma = {
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  } as unknown as PrismaService;
  return { tx, prisma, versions };
}

describe('BP-SCHOOL-RENAME-001 FR-016: owner school rename is versioned', () => {
  it('BP-SCHOOL-RENAME-001 FR-016: a rename with base_version appends version 1 and never sets the name in place', async () => {
    const { tx, prisma, versions } = setup();
    await updateOwnerSchool(prisma, SCHOOL, TENANT, {
      name: 'Riverside Primary',
      base_version: 0,
      intent_id: INTENT,
    });
    expect(versions).toHaveLength(1);
    expect(versions[0]).toMatchObject({
      version: 1,
      display_name: 'Riverside Primary',
      intent_id: INTENT,
      organization_id: LEAF,
    });
    // The profile update carries no name column; the label is mirrored only
    // by the versioned rename itself.
    const profileData = tx.schools.update.mock.calls[0][0].data;
    expect(profileData).not.toHaveProperty('name');
  });

  it('BP-SCHOOL-RENAME-001 FR-016: a replayed rename with the same intent_id returns the same version and writes no second row', async () => {
    const { prisma, versions } = setup();
    const body = {
      name: 'Riverside Primary',
      base_version: 0,
      intent_id: INTENT,
    };
    await updateOwnerSchool(prisma, SCHOOL, TENANT, body);
    await updateOwnerSchool(prisma, SCHOOL, TENANT, body);
    expect(versions).toHaveLength(1);
    expect(versions[0].version).toBe(1);
  });

  it('BP-SCHOOL-RENAME-001 FR-016: a rename without base_version is refused before any write', async () => {
    const { tx, prisma } = setup();
    await expect(
      updateOwnerSchool(prisma, SCHOOL, TENANT, {
        name: 'Riverside Primary',
        intent_id: INTENT,
      }),
    ).rejects.toMatchObject({ code: 'SCHOOL.NAME.BASE_VERSION_REQUIRED' });
    expect(tx.school_name_versions.create).not.toHaveBeenCalled();
    expect(tx.schools.update).not.toHaveBeenCalled();
  });

  it('BP-SCHOOL-RENAME-001 FR-016: a stale base_version is a version conflict and writes nothing', async () => {
    const { tx, prisma, versions } = setup();
    versions.push({
      version: 1,
      display_name: 'Old',
      intent_id: 'older-intent-0001',
      organization_id: LEAF,
    });
    await expect(
      updateOwnerSchool(prisma, SCHOOL, TENANT, {
        name: 'Riverside Primary',
        base_version: 0,
        intent_id: INTENT,
      }),
    ).rejects.toMatchObject({ code: 'SCHOOL.NAME.VERSION_CONFLICT' });
    expect(versions).toHaveLength(1);
    expect(tx.schools.update).not.toHaveBeenCalled();
  });
});
