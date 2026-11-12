import { NotFoundException } from '@nestjs/common';
import { OfflinePacksService } from './offline-packs.service';
import {
  OFFLINE_RECOVERY_UNAVAILABLE,
  evaluateSupportClaim,
  type OfflineRecoveryEvidenceCohort,
  type OfflineRecoveryPolicyInput,
} from '../common/graph-offline-recovery-policy-helper';
import {
  OfflineRecoveryIssuancePolicy,
  type OfflineRecoveryIssuance,
  type OfflineRecoveryIssuanceContext,
} from './offline-recovery-issuance.helper';

// Admitting stub for the pre-feature-28 mapping cases below: the admission
// itself is proven against the real policy in the BP-COUNTRY-PROFILE cases.
const ADMITTED: OfflineRecoveryIssuanceContext = {
  operation: 'offline.pack.list',
  stamp: { profile_id: 'FIXTURE_PROFILE', profile_generation: 1 },
  keys: [
    {
      countryCode: 'KE',
      institutionType: 'primary_day',
      profileId: 'FIXTURE_PROFILE',
    },
  ],
  organizationIds: ['sch-1'],
};
function admittingIssuance(): OfflineRecoveryIssuance {
  return {
    admit: jest.fn().mockResolvedValue(ADMITTED),
    filterOperations: jest.fn((entries: readonly unknown[]) =>
      entries.filter((e): e is never => typeof e === 'string'),
    ),
    isCurrent: jest.fn().mockReturnValue(true),
    assertCurrent: jest.fn(),
  };
}

const CREATED = new Date('2026-01-01T00:00:00.000Z');

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: 'pack-1',
    tenant_id: 't1',
    name: 'Term 1 Maths',
    version: '3',
    data_size_bytes: BigInt(2048),
    manifest: {
      school_id: 'sch-1',
      description: 'desc',
      course_id: 'crs-1',
      department_id: 'dep-1',
      class_id: 'cls-1',
      term_id: 'trm-1',
      file_count: 5,
      extra: 'kept',
    },
    is_current: true,
    created_at: CREATED,
    download_count: BigInt(7),
    ...overrides,
  };
}

describe('OfflinePacksService', () => {
  let prisma: {
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
    courses: { findMany: jest.Mock };
    departments: { findMany: jest.Mock };
  };
  let service: OfflinePacksService;

  beforeEach(() => {
    prisma = {
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn(),
      courses: { findMany: jest.fn().mockResolvedValue([]) },
      departments: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new OfflinePacksService(prisma as never, admittingIssuance());
  });

  describe('list', () => {
    it('maps a full row to the portal view and resolves relation names', async () => {
      prisma.$queryRaw.mockResolvedValue([row()]);
      prisma.courses.findMany.mockResolvedValue([
        { id: 'crs-1', course_name: 'Calculus' },
      ]);
      prisma.departments.findMany.mockResolvedValue([
        { id: 'dep-1', name: 'Science' },
      ]);
      const [view] = await service.list('t1');
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
      // relation lookups are tenant-scoped and batched by the row ids
      expect(prisma.courses.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 't1', id: { in: ['crs-1'] } },
        select: { id: true, course_name: true },
      });
      expect(prisma.departments.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          organization_id: { in: ['sch-1'] },
          id: { in: ['dep-1'] },
        },
        select: { id: true, name: true },
      });
      expect(view).toEqual({
        id: 'pack-1',
        tenant_id: 't1',
        school_id: 'sch-1',
        name: 'Term 1 Maths',
        description: 'desc',
        course_id: 'crs-1',
        department_id: 'dep-1',
        class_id: 'cls-1',
        term_id: 'trm-1',
        manifest: row().manifest,
        size_bytes: 2048,
        file_count: 5,
        version: 3,
        is_published: true,
        published_at: CREATED.toISOString(),
        download_count: 7,
        created_at: CREATED.toISOString(),
        courses: { name: 'Calculus' },
        departments: { name: 'Science' },
      });
    });

    it('leaves relations null when ids are unset or unresolved', async () => {
      // course_id present but not found; department_id absent from manifest
      prisma.$queryRaw.mockResolvedValue([
        row({ manifest: { course_id: 'missing-crs', file_count: 1 } }),
      ]);
      const [view] = await service.list('t1');
      expect(view.courses).toBeNull();
      expect(view.departments).toBeNull();
      // no department ids to resolve -> the departments lookup is skipped
      expect(prisma.departments.findMany).not.toHaveBeenCalled();
    });

    it('applies the class filter branch when classId is supplied', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      const res = await service.list('t1', 'cls-1');
      expect(res).toEqual([]);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('defaults derived fields for sparse rows', async () => {
      prisma.$queryRaw.mockResolvedValue([
        row({
          version: null,
          data_size_bytes: null,
          manifest: null,
          is_current: false,
          download_count: 0,
        }),
      ]);
      const [view] = await service.list('t1');
      expect(view.version).toBe(1);
      expect(view.size_bytes).toBeNull();
      expect(view.manifest).toEqual({});
      expect(view.file_count).toBe(0);
      expect(view.school_id).toBeNull();
      expect(view.is_published).toBe(false);
      expect(view.published_at).toBeNull();
      expect(view.download_count).toBe(0);
    });

    it('falls back to version 1 when the version string is non-numeric', async () => {
      prisma.$queryRaw.mockResolvedValue([row({ version: 'abc' })]);
      const [view] = await service.list('t1');
      expect(view.version).toBe(1);
    });

    it('treats a non-string manifest field as null', async () => {
      prisma.$queryRaw.mockResolvedValue([
        row({ manifest: { school_id: 123, file_count: 'nope' } }),
      ]);
      const [view] = await service.list('t1');
      expect(view.school_id).toBeNull();
      expect(view.file_count).toBe(0);
    });
  });

  describe('create', () => {
    it('inserts and returns the mapped view (rich payload)', async () => {
      prisma.$queryRaw.mockResolvedValue([row({ download_count: 0 })]);
      const view = await service.create('t1', {
        name: 'Term 1 Maths',
        description: 'desc',
        school_id: 'sch-1',
        course_id: 'crs-1',
        department_id: 'dep-1',
        class_id: 'cls-1',
        term_id: 'trm-1',
        manifest: { foo: 'bar' },
        size_bytes: 2048,
        file_count: 5,
        is_published: true,
      });
      expect(view.id).toBe('pack-1');
      expect(view.download_count).toBe(0);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('applies defaults for a minimal payload', async () => {
      prisma.$queryRaw.mockResolvedValue([
        row({ is_current: false, data_size_bytes: null, download_count: 0 }),
      ]);
      const view = await service.create('t1', { name: 'Bare' });
      expect(view.is_published).toBe(false);
      expect(view.size_bytes).toBeNull();
    });
  });

  describe('recordDownload', () => {
    it('throws NotFound when the pack is not in the tenant', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      await expect(
        service.recordDownload('t1', 'u1', 'pack-1', {}),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('inserts a download row with a device id', async () => {
      prisma.$queryRaw.mockResolvedValue([{ id: 'pack-1' }]);
      prisma.$executeRaw.mockResolvedValue(1);
      await service.recordDownload('t1', 'u1', 'pack-1', {
        device_id: 'dev-9',
      });
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    });

    it('tolerates missing/!string device info (null device id)', async () => {
      prisma.$queryRaw.mockResolvedValue([{ id: 'pack-1' }]);
      prisma.$executeRaw.mockResolvedValue(1);
      await service.recordDownload('t1', 'u1', 'pack-1');
      await service.recordDownload('t1', 'u1', 'pack-1', { device_id: 42 });
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
    });
  });

  describe('logInstall', () => {
    it('inserts an install row from device info', async () => {
      prisma.$executeRaw.mockResolvedValue(1);
      await service.logInstall('t1', 'u1', {
        device_id: 'dev-9',
        platform: 'android',
        browser: 'chrome',
      });
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    });

    it('tolerates absent device info (all null)', async () => {
      prisma.$executeRaw.mockResolvedValue(1);
      await service.logInstall('t1', 'u1');
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    });
  });
});

// ---------------------------------------------------------------------------
// Feature 28 D3 primitive (features/anchors/BPA-OFFLINE-RECOVERY.json).
// Real OfflineRecoveryIssuancePolicy over a synthetic Kenyan cohort fixture;
// no real cohort exists until LB-04-FACTS.

const NOW = new Date('2026-11-10T08:00:00.000Z');
const FROM = new Date('2026-11-01T00:00:00.000Z');
const KENYA_PROFILE = 'FIXTURE_KE_PRIMARY_DAY_V1';
const KENYA_COHORT: OfflineRecoveryEvidenceCohort = {
  cohortId: 'cohort-ke-primary-day-fixture',
  countryCode: 'KE',
  institutionType: 'primary_day',
  recruitment: 'synthetic fixture school',
  setting: 'primary day school',
  device: 'low-end Android fixture',
  language: 'English',
  limitations: 'synthetic; not a production cohort',
};

function kenyaInput(): OfflineRecoveryPolicyInput {
  const verdict = evaluateSupportClaim(
    {
      profileId: KENYA_PROFILE,
      countryCode: 'KE',
      institutionType: 'primary_day',
      operations: [
        'offline.pack.list',
        'offline.pack.create',
        'offline.pack.download',
      ],
      evidenceCohortId: KENYA_COHORT.cohortId,
    },
    [KENYA_COHORT],
    FROM,
    3,
    NOW,
  );
  if (!verdict.accepted) throw new Error('fixture claim must be accepted');
  return {
    version: 1,
    profileId: KENYA_PROFILE,
    activating: true,
    profileGeneration: 3,
    tuples: verdict.tuples,
    cohorts: [KENYA_COHORT],
  };
}

/** Prisma double: one tenant (country) with one leaf school (type). */
function schoolPrisma(countryCode: string, institutionType: string) {
  return {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: countryCode }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'teacher', organization_id: 'org-1' }]),
    },
    schools: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { organization_id: 'org-1', type: institutionType },
        ]),
    },
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
    courses: { findMany: jest.fn().mockResolvedValue([]) },
    departments: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

function serviceFor(prisma: ReturnType<typeof schoolPrisma>) {
  return new OfflinePacksService(
    prisma as never,
    new OfflineRecoveryIssuancePolicy(prisma as never, kenyaInput(), () => NOW),
  );
}

/** Flatten a Prisma.sql template into its text and values for assertions. */
function sqlOf(call: unknown[]): { text: string; values: unknown[] } {
  const query = call[0] as { strings?: string[]; values?: unknown[]; sql?: string };
  return {
    text: (query.strings ?? [query.sql ?? '']).join('?'),
    values: query.values ?? [],
  };
}

describe('OfflinePacksService profile admission (feature 28)', () => {
  it('primitive: BP-COUNTRY-PROFILE-EVIDENCE-AC-001: A passing Kenyan school/provider cohort cannot enable another country or institution variant', async () => {
    // Kenyan primary-day school: admitted, issued pack is profile-stamped,
    // school-scoped, and its manifest keeps only admitted operations.
    const kenya = schoolPrisma('KE', 'primary_day');
    kenya.$queryRaw.mockResolvedValue([
      {
        id: 'pack-1',
        tenant_id: 't-ke',
        name: 'Term 1',
        version: '1',
        data_size_bytes: null,
        manifest: {},
        is_current: false,
        created_at: NOW,
        download_count: 0,
        profile_id: KENYA_PROFILE,
        profile_generation: 3,
      },
    ]);
    await serviceFor(kenya).create(
      't-ke',
      {
        name: 'Term 1',
        manifest: { operations: ['offline.pack.download', 'sync.replay', 'x'] },
      },
      'user-ke',
    );
    const insert = sqlOf(kenya.$queryRaw.mock.calls[0]);
    expect(insert.text).toContain('organization_id');
    expect(insert.text).toContain('profile_generation');
    expect(insert.values).toEqual(
      expect.arrayContaining(['t-ke', 'org-1', KENYA_PROFILE, 3]),
    );
    const manifest = JSON.parse(
      insert.values.find(
        (v): v is string => typeof v === 'string' && v.startsWith('{'),
      ) as string,
    );
    expect(manifest.operations).toEqual(['offline.pack.download']);
    expect(manifest.profile_id).toBe(KENYA_PROFILE);
    expect(manifest.profile_generation).toBe(3);

    // The Kenyan list reads only stamped packs of the admitted school.
    kenya.$queryRaw.mockReset().mockResolvedValue([]);
    await serviceFor(kenya).list('t-ke', undefined, 'user-ke');
    const listSql = sqlOf(kenya.$queryRaw.mock.calls[0]);
    expect(listSql.text).toContain('p.tenant_id =');
    expect(listSql.text).toContain('p.organization_id = ANY(');
    expect(listSql.text).toContain('p.profile_generation =');
    expect(listSql.values).toEqual(
      expect.arrayContaining(['t-ke', ['org-1'], KENYA_PROFILE, 3]),
    );

    // Same operation, second country and university variant: refused with
    // the typed unavailable outcome before any pack read.
    for (const other of [
      schoolPrisma('UG', 'primary_day'),
      schoolPrisma('KE', 'university'),
    ]) {
      for (const attempt of [
        () => serviceFor(other).list('t-x', undefined, 'user-x'),
        () => serviceFor(other).create('t-x', { name: 'P' }, 'user-x'),
        () => serviceFor(other).recordDownload('t-x', 'user-x', 'pack-1'),
      ]) {
        const error = await attempt().then(
          () => null,
          (e: { code?: string; getStatus?: () => number }) => e,
        );
        expect(error?.code).toBe(OFFLINE_RECOVERY_UNAVAILABLE.code);
        expect(error?.getStatus?.()).toBe(OFFLINE_RECOVERY_UNAVAILABLE.status);
      }
      expect(other.$queryRaw).not.toHaveBeenCalled();
      expect(other.$executeRaw).not.toHaveBeenCalled();
    }

    // The Kenyan claim stays valid after the refusals.
    kenya.$queryRaw.mockReset().mockResolvedValue([
      { id: 'pack-1', profile_id: KENYA_PROFILE, profile_generation: 3 },
    ]);
    kenya.$executeRaw.mockResolvedValue(1);
    await serviceFor(kenya).recordDownload('t-ke', 'user-ke', 'pack-1');
    expect(sqlOf(kenya.$executeRaw.mock.calls[0]).values).toEqual(
      expect.arrayContaining(['t-ke', 'pack-1', 'user-ke', KENYA_PROFILE, 3]),
    );
  });

  it('refuses a stale-generation or unstamped pack on download with the typed outcome', async () => {
    for (const stamp of [
      { profile_id: KENYA_PROFILE, profile_generation: 2 },
      { profile_id: null, profile_generation: null },
      { profile_id: 'OTHER_PROFILE', profile_generation: 3 },
    ]) {
      const kenya = schoolPrisma('KE', 'primary_day');
      kenya.$queryRaw.mockResolvedValue([{ id: 'pack-1', ...stamp }]);
      await expect(
        serviceFor(kenya).recordDownload('t-ke', 'user-ke', 'pack-1'),
      ).rejects.toMatchObject({ code: OFFLINE_RECOVERY_UNAVAILABLE.code });
      expect(kenya.$executeRaw).not.toHaveBeenCalled();
    }
  });

  it('denies every pack operation under the default FIRST_SCHOOL_PORTAL_V1 policy without any read', async () => {
    const prisma = schoolPrisma('KE', 'primary_day');
    const service = new OfflinePacksService(prisma as never);
    await expect(service.list('t1', undefined, 'u1')).rejects.toMatchObject({
      code: OFFLINE_RECOVERY_UNAVAILABLE.code,
    });
    await expect(service.create('t1', { name: 'P' }, 'u1')).rejects.toMatchObject({
      code: OFFLINE_RECOVERY_UNAVAILABLE.code,
    });
    expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});
