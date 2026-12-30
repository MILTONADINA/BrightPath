/**
 * FR-013 (BP-ICT-SERVICE-INVENTORY-001, BP-ICT-SERVICE-INVENTORY-AC-001):
 * register or update an ICT service/integration dependency without granting
 * provider activation or secret access. Written, not run (owner order
 * 2026-11-10: tests run only after the whole platform is coded).
 */
import { AuditService } from '../../audit/audit.service';
import { ErrorCode } from '../../common/errors/error-codes';
import { IctAdminCapabilityGuard } from './ict-admin-capability.guard';
import { createIctAdminFakePrisma } from './ict-admin.fake-prisma';
import {
  ADMIN_A,
  OTHER_TENANT,
  OWNER,
  S1,
  S2,
  TENANT,
  codeOf,
  grantSource,
  httpContext,
  reflector,
  scopeFor,
  validationErrors,
} from './ict-admin.test-support';
import { isSecretShaped } from './ict-reference.validator';
import { IctReleaseAuthorityGuard } from './ict-release-authority.guard';
import { IctServicesController } from './ict-services.controller';
import { IctServiceCreateDto, IctServiceUpdateDto } from './ict-services.dto';
import { ICT_SERVICE_SELECT } from './ict-services.helper';
import { IctServicesService } from './ict-services.service';

const INTENT = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1';

// Secret-shaped fixtures are assembled at runtime so no literal credential
// shape is committed to the repository.
const FAKE_LIVE_KEY = ['sk', 'live', '51HxAbCdEfGhIjKlMnOpQrStUv'].join('_');
const FAKE_JWT = ['ey', 'JhbGciOiJIUzI1NiJ9', '.', 'ey', 'JzdWIiOiIxIn0'].join(
  '',
);
const FAKE_CLOUD_KEY = 'AK' + 'IA' + 'ABCDEFGHIJKLMNOP';
const URL_WITH_USER = ['https://user', 'pass@example.org'].join(':');

function validCreate(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: INTENT,
    organization_id: S1,
    name: 'Student information system',
    owner_id: OWNER,
    status: 'in_use',
    separate_authority_dependencies: ['BP-INT-PROVIDER-001'],
    ...overrides,
  };
}

function setup() {
  const fake = createIctAdminFakePrisma();
  fake.seed('profiles', { id: OWNER, tenant_id: TENANT, organization_id: S1 });
  const service = new IctServicesService(
    fake.prisma as never,
    new AuditService(fake.prisma as never),
  );
  return { fake, service };
}

describe('feature 20 BP-ICT-SERVICE-INVENTORY-001 FR-013 ICT service record stores references and metadata only', () => {
  it('has no credential column in the response allowlist', () => {
    const keys = Object.keys(ICT_SERVICE_SELECT).join(',');
    expect(keys).not.toMatch(
      /secret|password|token|credential|api_key|private/i,
    );
  });

  it.each([
    ['provider_account_ref', FAKE_LIVE_KEY],
    ['provider_account_ref', FAKE_JWT],
    ['environment', URL_WITH_USER],
    ['provider_account_ref', FAKE_CLOUD_KEY],
    ['provider_account_ref', 'abcdefghijklmnopqrstuvwxyz0123456789ABCD'],
    ['name', 'SIS api_key=1234'],
  ])('refuses a secret-shaped %s', (field, value) => {
    expect(
      validationErrors(IctServiceCreateDto, validCreate({ [field]: value })),
    ).toContain(field);
  });

  it('refuses any approved reference while the v1 kind vocabulary is empty (O-20-2 members OPEN)', () => {
    const errors = validationErrors(
      IctServiceCreateDto,
      validCreate({
        approved_reference: { kind: 'provider_account', identifier: 'acct-01' },
      }),
    );
    expect(errors).toContain('approved_reference.kind');
  });

  it('refuses a status outside the closed vocabulary and a client-supplied credential field', () => {
    expect(
      validationErrors(
        IctServiceCreateDto,
        validCreate({ status: 'activated' }),
      ),
    ).toContain('status');
    expect(
      validationErrors(IctServiceCreateDto, validCreate({ api_secret: 'x' })),
    ).toContain('api_secret');
  });

  it('requires at least one explicit separate-authority dependency from the closed list', () => {
    expect(
      validationErrors(
        IctServiceCreateDto,
        validCreate({ separate_authority_dependencies: [] }),
      ),
    ).toContain('separate_authority_dependencies');
    expect(
      validationErrors(
        IctServiceCreateDto,
        validCreate({ separate_authority_dependencies: ['provider.activate'] }),
      ),
    ).toContain('separate_authority_dependencies');
  });

  it('accepts opaque, non-secret binding references', () => {
    expect(
      validationErrors(
        IctServiceCreateDto,
        validCreate({
          provider_account_ref: 'acct.school-1',
          environment: 'sandbox',
        }),
      ),
    ).toEqual([]);
    expect(isSecretShaped('asia-south1')).toBe(false);
  });

  it('creates a record whose response grants neither activation nor secret access, with an atomic audit fact', async () => {
    const { fake, service } = setup();
    const out = await service.create(
      scopeFor('ict.service.write'),
      validCreate() as IctServiceCreateDto,
    );
    expect(out).toMatchObject({
      organization_id: S1,
      grants_provider_activation: false,
      grants_secret_access: false,
    });
    const audit = fake.rowsOf('audit_logs');
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      tenant_id: TENANT,
      user_id: ADMIN_A,
      resource_id: out.id,
      school_id: S1,
    });
    expect(JSON.stringify(audit[0].changes)).not.toContain(
      'Student information system',
    );
  });

  it('is ZERO_OR_ONE: a replay returns the first outcome; a changed body under the same intent conflicts', async () => {
    const { fake, service } = setup();
    const scope = scopeFor('ict.service.write');
    const first = await service.create(
      scope,
      validCreate() as IctServiceCreateDto,
    );
    const again = await service.create(
      scope,
      validCreate() as IctServiceCreateDto,
    );
    expect(again.id).toBe(first.id);
    expect(fake.rowsOf('ict_service_records')).toHaveLength(1);
    expect(
      await codeOf(
        service.create(
          scope,
          validCreate({ name: 'Other' }) as IctServiceCreateDto,
        ),
      ),
    ).toBe(ErrorCode.ICT_INTENT_CONFLICT);
  });

  it('refuses a leaf the capability was not granted at, and an owner from another leaf', async () => {
    const { service, fake } = setup();
    expect(
      await codeOf(
        service.create(
          scopeFor('ict.service.write'),
          validCreate({ organization_id: S2 }) as IctServiceCreateDto,
        ),
      ),
    ).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
    const otherOwner = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2';
    fake.seed('profiles', {
      id: otherOwner,
      tenant_id: TENANT,
      organization_id: S2,
    });
    expect(
      await codeOf(
        service.create(
          scopeFor('ict.service.write'),
          validCreate({ owner_id: otherOwner }) as IctServiceCreateDto,
        ),
      ),
    ).toBe(ErrorCode.ICT_RESOURCE_NOT_FOUND);
  });

  it('answers the uniform not-found for sibling-leaf and foreign-tenant ids, and conflicts on a stale version', async () => {
    const { service } = setup();
    const created = await service.create(
      scopeFor('ict.service.write'),
      validCreate() as IctServiceCreateDto,
    );
    const patch = {
      intent_id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd2',
      version: 1,
      status: 'retired',
    } as IctServiceUpdateDto;
    expect(
      await codeOf(
        service.update(
          scopeFor('ict.service.write', ADMIN_A, [S2]),
          created.id,
          patch,
        ),
      ),
    ).toBe(ErrorCode.ICT_RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        service.update(
          scopeFor('ict.service.write', ADMIN_A, [S1], OTHER_TENANT),
          created.id,
          patch,
        ),
      ),
    ).toBe(ErrorCode.ICT_RESOURCE_NOT_FOUND);
    const updated = await service.update(
      scopeFor('ict.service.write'),
      created.id,
      patch,
    );
    expect(updated).toMatchObject({ status: 'retired', version: 2 });
    expect(
      await codeOf(
        service.update(scopeFor('ict.service.write'), created.id, {
          ...patch,
          intent_id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd3',
        } as IctServiceUpdateDto),
      ),
    ).toBe(ErrorCode.ICT_VERSION_CONFLICT);
  });

  it('authorizes only the exact ict.service capability at an explicit leaf', async () => {
    const guard = (rows: Parameters<typeof grantSource>[0]) =>
      new IctAdminCapabilityGuard(reflector(), grantSource(rows));
    const req = () =>
      ({ user: { tenant_id: TENANT, sub: ADMIN_A } }) as Record<
        string,
        unknown
      >;
    const ctx = (r: Record<string, unknown>) =>
      httpContext(IctServicesController, 'create', r);
    expect(
      await codeOf(
        guard([
          { capability: 'ict.ticket.read', organization_id: S1 },
        ]).canActivate(ctx(req())),
      ),
    ).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
    expect(
      await codeOf(
        guard([
          { capability: 'ict.service.write', organization_id: null },
        ]).canActivate(ctx(req())),
      ),
    ).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
    expect(
      await codeOf(
        new IctAdminCapabilityGuard(reflector()).canActivate(ctx(req())),
      ),
    ).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
    const ok = req();
    await expect(
      guard([
        { capability: 'ict.service.write', organization_id: S1 },
      ]).canActivate(ctx(ok)),
    ).resolves.toBe(true);
    expect(ok.ictAdminScope).toMatchObject({
      organizationIds: [S1],
      capability: 'ict.service.write',
    });
  });

  it.each(['list', 'create', 'update'])(
    'carries the release marker and is disabled under FIRST_SCHOOL_PORTAL_V1 (%s)',
    (handler) => {
      const guard = new IctReleaseAuthorityGuard(reflector());
      let body: unknown;
      try {
        guard.canActivate(httpContext(IctServicesController, handler, {}));
      } catch (error) {
        body = (error as { getResponse: () => unknown }).getResponse();
      }
      expect(body).toMatchObject({
        statusCode: 404,
        code: 'RELEASE.OPERATION.DISABLED',
        retryable: false,
      });
    },
  );
});
