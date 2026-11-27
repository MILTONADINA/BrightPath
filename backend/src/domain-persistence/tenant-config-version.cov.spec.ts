import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { TenantConfigVersionService } from './tenant-config-version.service';
import * as registry from './tenant-config-registry.helper';
import * as gate from './tenant-effect-gate.helper';
import { requestDigest } from './domain-persistence-identity.helper';

jest.mock('../common/tenant-timezone.util', () => ({
  resolveTenantLocalDate: jest.fn().mockResolvedValue('2026-03-10'),
}));
jest.mock('./tenant-effect-gate.helper', () => ({
  assertTenantAcceptsNewEffects: jest.fn().mockResolvedValue(undefined),
}));

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
const ACTOR = '00000000-0000-4000-8000-0000000000e1';
const INTENT = '00000000-0000-4000-8000-0000000000f2';
const actor = {
  tenantId: TENANT,
  actorId: ACTOR,
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};
const dto = {
  value: { label: 'x' },
  base_version: 0,
  organization_id: SCHOOL,
  intent_id: INTENT,
} as never;
const row = (over: Record<string, unknown> = {}) => ({
  tenant_id: TENANT,
  key: 'k',
  organization_id: SCHOOL,
  version: 1,
  schema_version: 1,
  effective_from: new Date('2026-03-10T00:00:00Z'),
  value: { label: 'x' },
  request_digest: 'd',
  ...over,
});
const codeOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return (
      (e as { response?: { code: string }; code?: string }).response?.code ??
      (e as { code?: string }).code
    );
  }
  return undefined;
};

function mk() {
  const prisma: Record<string, any> = {
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }) },
    tenant_config_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
  };
  prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
  const audit = { logAwait: jest.fn() };
  return {
    prisma,
    audit,
    svc: new TenantConfigVersionService(prisma as never, audit as never),
  };
}

describe('TenantConfigVersionService.put with a registered key', () => {
  beforeEach(() => {
    jest
      .spyOn(registry, 'tenantConfigDefinition')
      .mockReturnValue({
        schemaVersion: 1,
        keys: ['label'],
        validate: () => true,
      });
    jest.spyOn(registry, 'tenantConfigValueValid').mockReturnValue(true);
  });
  afterEach(() => jest.restoreAllMocks());

  it('404s for a school that is not in the tenant', async () => {
    const { prisma, svc } = mk();
    prisma.organizations.findFirst.mockResolvedValue(null);
    expect(await codeOf(svc.put(actor, 'k', dto))).toBe(
      ErrorCode.PERSISTENCE_RESOURCE_NOT_FOUND,
    );
    expect(prisma.organizations.findFirst.mock.calls[0][0].where).toEqual({
      id: SCHOOL,
      tenant_id: TENANT,
    });
  });

  it('refuses an invalid value for the key', async () => {
    jest.spyOn(registry, 'tenantConfigValueValid').mockReturnValue(false);
    const { prisma, svc } = mk();
    expect(await codeOf(svc.put(actor, 'k', dto))).toBe(
      ErrorCode.VALIDATION_FIELD_INVALID,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('appends the next version with an audit row inside the tenant and school', async () => {
    const { prisma, audit, svc } = mk();
    prisma.tenant_config_versions.create.mockResolvedValue(row());
    const view = await svc.put(actor, 'k', dto);
    expect(view).toMatchObject({ version: 1 });
    expect(
      prisma.tenant_config_versions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      key: 'k',
      version: 1,
      intent_id: INTENT,
      created_by: ACTOR,
    });
    expect(audit.logAwait.mock.calls[0][0]).toMatchObject({
      tenantId: TENANT,
      userId: ACTOR,
      action: 'CREATE',
      changes: { key: 'k', version: 1 },
    });
    expect(gate.assertTenantAcceptsNewEffects).toHaveBeenCalled();
  });

  it('refuses a stale base version', async () => {
    const { prisma, svc } = mk();
    prisma.tenant_config_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version: 4 });
    expect(await codeOf(svc.put(actor, 'k', dto))).toBe(
      ErrorCode.TENANT_CONFIG_VERSION_CONFLICT,
    );
    expect(prisma.tenant_config_versions.create).not.toHaveBeenCalled();
  });

  it('maps a unique violation to a version conflict and rethrows other errors', async () => {
    const { prisma, svc } = mk();
    prisma.tenant_config_versions.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    expect(await codeOf(svc.put(actor, 'k', dto))).toBe(
      ErrorCode.TENANT_CONFIG_VERSION_CONFLICT,
    );
    const boom = new Error('boom');
    prisma.tenant_config_versions.create.mockRejectedValue(boom);
    await expect(svc.put(actor, 'k', dto)).rejects.toBe(boom);
  });

  it('replays an identical intent in the same school and refuses a changed one', async () => {
    const { prisma, svc } = mk();
    const digest = requestDigest({
      key: 'k',
      ...(dto as object),
      intent_id: undefined,
    });
    prisma.tenant_config_versions.findFirst.mockResolvedValue(
      row({ request_digest: digest }),
    );
    expect(await svc.put(actor, 'k', dto)).toMatchObject({ version: 1 });
    expect(prisma.tenant_config_versions.create).not.toHaveBeenCalled();
    prisma.tenant_config_versions.findFirst.mockResolvedValue(
      row({ request_digest: 'will-not-match' }),
    );
    expect(await codeOf(svc.put(actor, 'k', dto))).toBe(
      'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    );
    expect(
      prisma.tenant_config_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: TENANT, intent_id: INTENT });
  });
});
