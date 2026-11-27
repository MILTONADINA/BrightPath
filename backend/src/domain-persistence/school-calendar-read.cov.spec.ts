import { ErrorCode } from '../common/errors/error-codes';
import type { DomainPersistenceActor } from './domain-persistence-identity.helper';
import { SchoolCalendarReader } from './school-calendar-read.helper';
import * as registry from './tenant-config-registry.helper';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
const actor: DomainPersistenceActor = {
  tenantId: TENANT,
  actorId: '00000000-0000-4000-8000-0000000000c1',
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};
const code = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return (e as { code: string }).code;
  }
  return undefined;
};

describe('SchoolCalendarReader.effectiveOn edge refusals', () => {
  beforeEach(() => {
    jest
      .spyOn(registry, 'tenantConfigDefinition')
      .mockReturnValue({ schemaVersion: 1, keys: [], validate: () => true });
  });
  afterEach(() => jest.restoreAllMocks());

  const mk = (school: unknown) => {
    const prisma = {
      organizations: { findFirst: jest.fn().mockResolvedValue(school) },
      tenant_config_versions: { findMany: jest.fn().mockResolvedValue([]) },
    };
    return { prisma, reader: new SchoolCalendarReader(prisma as never) };
  };

  it('rejects an impossible civil date before touching the database', async () => {
    const { reader, prisma } = mk({ id: SCHOOL });
    expect(
      await code(
        reader.effectiveOn(actor, {
          organization_id: SCHOOL,
          on: '2026-13-45',
        }),
      ),
    ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
    expect(
      await code(
        reader.effectiveOn(actor, {
          organization_id: SCHOOL,
          on: '2026-02-30',
        }),
      ),
    ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
  });

  it('answers not-found for a school outside the tenant even when the scope names it', async () => {
    const { reader, prisma } = mk(null);
    expect(
      await code(
        reader.effectiveOn(actor, {
          organization_id: SCHOOL,
          on: '2026-03-10',
        }),
      ),
    ).toBe(ErrorCode.PERSISTENCE_RESOURCE_NOT_FOUND);
    expect(prisma.organizations.findFirst.mock.calls[0][0].where).toEqual({
      id: SCHOOL,
      tenant_id: TENANT,
    });
    expect(prisma.tenant_config_versions.findMany).not.toHaveBeenCalled();
  });

  it('returns no version when no calendar override applies', async () => {
    const { reader, prisma } = mk({ id: SCHOOL });
    expect(
      await reader.effectiveOn(actor, {
        organization_id: SCHOOL,
        on: '2026-03-10',
      }),
    ).toEqual({
      organization_id: SCHOOL,
      on: '2026-03-10',
      version: null,
      effective_from: null,
    });
    expect(
      prisma.tenant_config_versions.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      key: 'school.calendar',
    });
  });
});
