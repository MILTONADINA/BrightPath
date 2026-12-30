/**
 * FR-003 / BP-BLUEPRINT-0031-AC-001 wiring: every caller-identified read in
 * the domain-persistence module goes through the disclosure helpers, so a
 * valid foreign UUID, a null scope or a forged closed class gets the same
 * opaque not-found as a missing row before any field is projected, and the
 * denial is counted by operation id and scope class only.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  discloseCatalogueRow,
  discloseOrCount,
  principalForVerifiedSchool,
} from '../common/domain-persistence-review/disclosure-wiring.helper';
import {
  isolationDenialSnapshot,
  resetIsolationDenialCounts,
} from '../common/domain-persistence-review/isolation-denial-counter';
import type { PrismaService } from '../prisma/prisma.service';
import { SchoolCalendarReader } from './school-calendar-read.helper';
import { TenantConfigVersionService } from './tenant-config-version.service';
import { TenantProvisioningService } from './tenant-provisioning.service';
import * as registry from './tenant-config-registry.helper';

const TENANT_A = '00000000-0000-4000-8000-0000000000a1';
const TENANT_B = '00000000-0000-4000-8000-0000000000a2';
const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
const SCHOOL_2 = '00000000-0000-4000-8000-0000000000b2';
const INTENT = '00000000-0000-4000-8000-0000000000ab';
const OPERATOR = { catalogueClasses: ['PROVISIONING'] as const };

async function errorOf(p: Promise<unknown>): Promise<DomainException> {
  try {
    await p;
  } catch (error) {
    expect(error).toBeInstanceOf(DomainException);
    return error as DomainException;
  }
  throw new Error('expected a DomainException');
}

function counted() {
  return isolationDenialSnapshot().map(
    ({ operationId, scopeClass, count }) =>
      `${operationId}|${scopeClass}|${count}`,
  );
}

describe('FR-003 disclosure wiring in domain-persistence reads', () => {
  beforeEach(() => resetIsolationDenialCounts());
  afterEach(() => jest.restoreAllMocks());

  describe('GET /platform/tenants/provision/:intentId', () => {
    const intent = {
      id: 'row-1',
      state: 'COMMITTED',
      provider_subject_hash: 'h',
      request_digest: 'd',
      tenant_id: TENANT_A,
      organization_ids: [SCHOOL],
      expires_at: new Date('2099-01-01T00:00:00Z'),
    };
    function service(row: unknown) {
      const prisma = {
        tenant_provisioning_intents: {
          findUnique: jest.fn().mockResolvedValue(row),
          updateMany: jest.fn(),
        },
        identity_invitations: { findFirst: jest.fn().mockResolvedValue(null) },
      };
      return new TenantProvisioningService(
        prisma as never,
        { logAwait: jest.fn() } as never,
        {} as never,
      );
    }

    it('positive control: an operator holding PROVISIONING reads the intent state', async () => {
      await expect(
        service(intent).status(OPERATOR, INTENT),
      ).resolves.toMatchObject({ state: 'COMMITTED', tenant_id: TENANT_A });
      expect(counted()).toEqual([]);
    });

    it('a principal without the PROVISIONING class gets the same opaque not-found as an unknown intent', async () => {
      const missing = await errorOf(service(null).status(OPERATOR, INTENT));
      const foreign = await errorOf(
        service(intent).status({ catalogueClasses: [] }, INTENT),
      );
      const otherClass = await errorOf(
        service(intent).status({ catalogueClasses: ['CONTROL_PLANE'] }, INTENT),
      );
      for (const e of [missing, foreign, otherClass]) {
        expect(e.code).toBe(ErrorCode.PERSISTENCE_RESOURCE_NOT_FOUND);
        expect(e.getResponse()).toEqual(missing.getResponse());
      }
      expect(counted()).toEqual([
        'platform.tenants.provision.status|PROVISIONING|2',
      ]);
    });

    it('a row with a forged, null or non-closed class is never projected', () => {
      const project = jest.fn();
      for (const scopeClass of [
        null,
        'TENANT',
        'CONTROL_PLANE',
        'provisioning',
      ]) {
        expect(() =>
          discloseCatalogueRow(
            'platform.tenants.provision.status',
            'PROVISIONING',
            OPERATOR,
            { scopeClass },
            project,
            'Provisioning intent',
          ),
        ).toThrow(DomainException);
      }
      expect(project).not.toHaveBeenCalled();
    });
  });

  describe('GET settings/tenant-config/school-calendar/effective', () => {
    const actor = {
      tenantId: TENANT_A,
      actorId: '00000000-0000-4000-8000-0000000000c1',
      scope: { tenantWide: false, organizationIds: [SCHOOL] },
    };
    function reader(rows: unknown[]) {
      jest
        .spyOn(registry, 'tenantConfigDefinition')
        .mockReturnValue({ schemaVersion: 1 } as never);
      const prisma = {
        organizations: {
          findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }),
        },
        tenant_config_versions: { findMany: jest.fn().mockResolvedValue(rows) },
      };
      return new SchoolCalendarReader(prisma as unknown as PrismaService);
    }
    const own = {
      tenant_id: TENANT_A,
      organization_id: SCHOOL,
      version: 1,
      effective_from: new Date('2026-01-05T00:00:00Z'),
    };

    it('positive control: an in-scope version is disclosed', async () => {
      await expect(
        reader([own]).effectiveOn(actor, {
          organization_id: SCHOOL,
          on: '2026-03-10',
        }),
      ).resolves.toMatchObject({ version: 1 });
      expect(counted()).toEqual([]);
    });

    it('drops and counts a foreign-tenant, null-scope or sibling-school row instead of projecting it', async () => {
      const leaked = [
        { ...own, tenant_id: TENANT_B, version: 7 },
        { ...own, tenant_id: null, version: 8 },
        { ...own, organization_id: SCHOOL_2, version: 9 },
      ];
      const view = await reader(leaked).effectiveOn(actor, {
        organization_id: SCHOOL,
        on: '2026-03-10',
      });
      expect(view).toMatchObject({ version: null, effective_from: null });
      expect(counted()).toEqual([
        'settings.tenant-config.school-calendar.effective|SCHOOL|3',
      ]);
    });

    it('a tenant-wide grant covers exactly the verified school for the read', () => {
      expect(
        principalForVerifiedSchool(
          TENANT_A,
          { tenantWide: true, organizationIds: [] },
          SCHOOL,
        ),
      ).toEqual({
        tenantId: TENANT_A,
        organizationIds: [SCHOOL],
      });
    });
  });

  describe('tenant-config reads', () => {
    const versionRow = {
      tenant_id: TENANT_A,
      key: 'k',
      organization_id: SCHOOL,
      version: 1,
      schema_version: 1,
      effective_from: new Date('2026-01-01T00:00:00Z'),
      value: { label: 'old' },
      request_digest: 'd',
    };
    function configService(row: unknown) {
      const prisma = {
        organizations: {
          findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }),
        },
        tenant_config_versions: { findFirst: jest.fn().mockResolvedValue(row) },
        $transaction: jest.fn(),
      };
      return {
        service: new TenantConfigVersionService(
          prisma as never,
          { logAwait: jest.fn() } as never,
        ),
        prisma,
      };
    }

    it('effectiveOn discloses an in-scope row and refuses a foreign or null-tenant row', async () => {
      const scope = { tenantId: TENANT_A, organizationId: SCHOOL };
      await expect(
        configService(versionRow).service.effectiveOn(
          scope,
          'k',
          new Date('2026-03-01'),
        ),
      ).resolves.toMatchObject({ version: 1 });
      await expect(
        configService({
          ...versionRow,
          tenant_id: TENANT_B,
        }).service.effectiveOn(scope, 'k', new Date('2026-03-01')),
      ).resolves.toBeNull();
      await expect(
        configService({ ...versionRow, tenant_id: null }).service.effectiveOn(
          scope,
          'k',
          new Date('2026-03-01'),
        ),
      ).resolves.toBeNull();
      expect(counted()).toEqual(['settings.tenant-config.effective|SCHOOL|2']);
    });

    it('put replay never projects a row from another school under the same intent', async () => {
      jest
        .spyOn(registry, 'tenantConfigDefinition')
        .mockReturnValue({ schemaVersion: 1 } as never);
      jest.spyOn(registry, 'tenantConfigValueValid').mockReturnValue(true);
      const { service, prisma } = configService({
        ...versionRow,
        organization_id: SCHOOL_2,
      });
      const actor = {
        tenantId: TENANT_A,
        actorId: '00000000-0000-4000-8000-0000000000e1',
        scope: { tenantWide: false, organizationIds: [SCHOOL] },
      };
      const dto = {
        value: { label: 'x' },
        base_version: 0,
        organization_id: SCHOOL,
        intent_id: INTENT,
      };
      const e = await errorOf(service.put(actor, 'k', dto));
      expect(e.code).toBe(
        ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      );
      expect(JSON.stringify(e.getResponse())).not.toContain('old');
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(counted()).toEqual(['settings.tenant-config.put.replay|SCHOOL|1']);
    });
  });

  it('counts carry only operation id, scope class and a number', () => {
    discloseOrCount(
      'settings.tenant-config.effective',
      { tenantId: TENANT_A, organizationIds: [SCHOOL] },
      { tenantId: TENANT_B, organizationId: SCHOOL },
      true,
      () => 1,
    );
    const [entry] = isolationDenialSnapshot();
    expect(Object.keys(entry).sort()).toEqual([
      'count',
      'operationId',
      'scopeClass',
    ]);
    expect(JSON.stringify(entry)).not.toContain(TENANT_B);
  });
});
