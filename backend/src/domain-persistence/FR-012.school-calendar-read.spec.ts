import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import type { DomainPersistenceActor } from './domain-persistence-identity.helper';
import {
  parseCivilDay,
  SCHOOL_CALENDAR_CONFIG_KEY,
  SCHOOL_CALENDAR_VERSION_TAKE,
  SchoolCalendarReader,
} from './school-calendar-read.helper';
import * as registry from './tenant-config-registry.helper';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
const FOREIGN_SCHOOL = '00000000-0000-4000-8000-0000000000b9';

const actor: DomainPersistenceActor = {
  tenantId: TENANT,
  actorId: '00000000-0000-4000-8000-0000000000c1',
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};

function makeReader(rows: unknown[] = [], school: unknown = { id: SCHOOL }) {
  const prisma = {
    organizations: { findFirst: jest.fn().mockResolvedValue(school) },
    tenant_config_versions: { findMany: jest.fn().mockResolvedValue(rows) },
  };
  return {
    prisma,
    reader: new SchoolCalendarReader(prisma as unknown as PrismaService),
  };
}

async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    expect(error).toBeInstanceOf(DomainException);
    return (error as DomainException).code;
  }
}

describe('FR-012 BP-TENANT-CONFIG-VERSION-AC-001 school calendar read path', () => {
  afterEach(() => jest.restoreAllMocks());

  it('denies by default while no calendar key is registered', async () => {
    const { reader, prisma } = makeReader();
    const code = await codeOf(
      reader.effectiveOn(actor, { organization_id: SCHOOL, on: '2026-03-10' }),
    );
    expect(code).toBe(ErrorCode.TENANT_CONFIG_KEY_UNKNOWN);
    expect(prisma.tenant_config_versions.findMany).not.toHaveBeenCalled();
  });

  it('missing tenant scope selects no override and never queries', async () => {
    const { reader, prisma } = makeReader();
    await expect(
      reader.effectiveOn(
        { ...actor, tenantId: '' },
        { organization_id: SCHOOL, on: '2026-03-10' },
      ),
    ).rejects.toBeInstanceOf(DomainException);
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
    expect(prisma.tenant_config_versions.findMany).not.toHaveBeenCalled();
  });

  describe('once a calendar key is registered', () => {
    beforeEach(() => {
      jest.spyOn(registry, 'tenantConfigDefinition').mockReturnValue({
        schemaVersion: 1,
        keys: [],
        validate: () => true,
      });
    });

    it('a historical date keeps the version effective then', async () => {
      const { reader, prisma } = makeReader([
        {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          version: 1,
          effective_from: new Date('2026-01-05T00:00:00.000Z'),
        },
      ]);
      await expect(
        reader.effectiveOn(actor, {
          organization_id: SCHOOL,
          on: '2026-03-10',
        }),
      ).resolves.toEqual({
        organization_id: SCHOOL,
        on: '2026-03-10',
        version: 1,
        effective_from: '2026-01-05',
      });
      const args = prisma.tenant_config_versions.findMany.mock.calls[0][0];
      expect(args.where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        key: SCHOOL_CALENDAR_CONFIG_KEY,
      });
      expect(args.take).toBeLessThanOrEqual(SCHOOL_CALENDAR_VERSION_TAKE);
      expect(prisma.organizations.findFirst.mock.calls[0][0].where).toEqual({
        id: SCHOOL,
        tenant_id: TENANT,
      });
    });

    it('ignores rows of another tenant or school even if returned', async () => {
      const { reader } = makeReader([
        {
          tenant_id: 'other',
          organization_id: SCHOOL,
          version: 9,
          effective_from: '2026-01-01',
        },
      ]);
      await expect(
        reader.effectiveOn(actor, {
          organization_id: SCHOOL,
          on: '2026-03-10',
        }),
      ).resolves.toMatchObject({ version: null, effective_from: null });
    });

    it('an out-of-scope school is an opaque not-found', async () => {
      const { reader, prisma } = makeReader();
      expect(
        await codeOf(
          reader.effectiveOn(actor, {
            organization_id: FOREIGN_SCHOOL,
            on: '2026-03-10',
          }),
        ),
      ).toBe(ErrorCode.PERSISTENCE_RESOURCE_NOT_FOUND);
      expect(prisma.tenant_config_versions.findMany).not.toHaveBeenCalled();
    });
  });

  it('parses only real civil days', () => {
    expect(parseCivilDay('2026-02-29')).toBeNull();
    expect(parseCivilDay('2026-03-10T00:00:00Z')).toBeNull();
    expect(parseCivilDay('2028-02-29')?.toISOString()).toBe(
      '2028-02-29T00:00:00.000Z',
    );
  });
});
