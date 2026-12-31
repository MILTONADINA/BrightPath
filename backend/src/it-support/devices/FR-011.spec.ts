/**
 * FR-011 (BP-ICT-DEVICE-INVENTORY-001, BP-ICT-DEVICE-INVENTORY-AC-001):
 * register or correct an ICT device record with minimum custody and
 * user-association data; inventory visibility reveals no credentials, private
 * device content or implied impersonation grant; changed custody preserves
 * history and current tenant/resource predicates.
 */
import { randomUUID } from 'node:crypto';
import { HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  DENY_ALL_ICT_GRANT_SOURCE,
  ICT_CAPABILITY,
  ICT_EXCLUDED_AUTHORITIES,
} from '../../common/capabilities/ict-support.capabilities';
import { IctDevicesService } from './ict-devices.service';
import {
  ICT_RELEASE_OPERATION_DISABLED_KEY,
  IctDevicesReleaseGuard,
} from './ict-devices-release.guard';
import { IctDevicesController } from './ict-devices.controller';
import { ICT_DEVICE_SELECT } from './ict-devices-projection.helper';
import {
  createFakeAudit,
  createFakeIctPrisma,
  grantSourceFor,
} from './ict-devices.fake-prisma';

const TENANT = randomUUID();
const OTHER_TENANT = randomUUID();
const S1 = randomUUID();
const S2 = randomUUID();
const TECH = randomUUID();
const STAFF = randomUUID();
const LEARNER = randomUUID();

const FORBIDDEN_FIELDS = [
  'serial_number',
  'mac_address',
  'ip_address',
  'os',
  'notes',
  'password',
  'credential',
  'token',
  'secret',
  'manufacturer',
  'model',
  'name',
  'tenant_id',
  'intent_digest',
  'intent_id',
  'created_by',
];

function setup(
  grants = [
    { capability: ICT_CAPABILITY.INVENTORY_READ, organization_id: S1 },
    { capability: ICT_CAPABILITY.INVENTORY_WRITE, organization_id: S1 },
  ],
) {
  const { prisma, state } = createFakeIctPrisma();
  state.organizations.push(
    { id: S1, tenant_id: TENANT },
    { id: S2, tenant_id: TENANT },
  );
  state.user_roles.push(
    {
      id: randomUUID(),
      user_id: STAFF,
      tenant_id: TENANT,
      organization_id: S1,
      role: 'teacher',
    },
    {
      id: randomUUID(),
      user_id: LEARNER,
      tenant_id: TENANT,
      organization_id: S1,
      role: 'student',
    },
  );
  const service = new IctDevicesService(
    prisma as never,
    createFakeAudit() as never,
    grantSourceFor(TECH, grants) as never,
  );
  return { service, state };
}

const actor = { tenantId: TENANT, actorId: TECH };

function registerBody(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: randomUUID(),
    organization_id: S1,
    asset_tag: 'LAP-0001',
    type: 'laptop',
    status: 'active' as const,
    location: 'Library',
    custodian_id: STAFF,
    ...overrides,
  };
}

async function expectCode(
  promise: Promise<unknown>,
  status: number,
  code?: string,
) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(HttpException);
  expect((error as HttpException).getStatus()).toBe(status);
  if (code)
    expect(
      ((error as HttpException).getResponse() as { code: string }).code,
    ).toBe(code);
}

describe('feature 20 BP-ICT-DEVICE-INVENTORY-001 FR-011 device register/correct with minimum custody data', () => {
  it('registers a device and returns only the allowlisted minimized projection', async () => {
    const { service } = setup();
    const result = await service.registerDevice(actor, registerBody());
    expect(Object.keys(result.device).sort()).toEqual(
      Object.keys(ICT_DEVICE_SELECT).sort(),
    );
    for (const field of FORBIDDEN_FIELDS)
      expect(result.device).not.toHaveProperty(field);
    expect(result.device.current_custodian_id).toBe(STAFF);
    expect(result.custody_event?.to_custodian_id).toBe(STAFF);
  });

  it('lists only the actor leaf, minimized, with no credential or private content', async () => {
    const { service, state } = setup();
    await service.registerDevice(actor, registerBody());
    state.ict_devices.push({
      id: randomUUID(),
      tenant_id: TENANT,
      organization_id: S2,
      asset_tag: 'S2-01',
      type: 'tablet',
      status: 'active',
      version: 1,
      created_at: new Date(),
      updated_at: new Date(),
      serial_number: 'SECRET-SN',
    });
    const page = await service.listDevices(actor, { limit: 100 });
    expect(page.data).toHaveLength(1);
    expect(page.data[0].organization_id).toBe(S1);
    expect(JSON.stringify(page)).not.toContain('SECRET-SN');
    expect(page.meta.limit).toBe(100);
  });

  it('is deny-by-default: the shipped grant source grants nothing (403, no read)', async () => {
    const { prisma } = createFakeIctPrisma();
    const service = new IctDevicesService(
      prisma as never,
      createFakeAudit() as never,
      DENY_ALL_ICT_GRANT_SOURCE,
    );
    await expectCode(service.listDevices(actor, {}), 403);
    await expectCode(service.registerDevice(actor, registerBody()), 403);
  });

  it('an inventory grant implies no other authority (write does not imply read; no impersonation)', async () => {
    const { service } = setup([
      { capability: ICT_CAPABILITY.INVENTORY_WRITE, organization_id: S1 },
    ]);
    await expectCode(service.listDevices(actor, {}), 403);
    const excluded = setup(
      ICT_EXCLUDED_AUTHORITIES.map((c) => ({
        capability: c,
        organization_id: S1,
      })),
    );
    await expectCode(excluded.service.listDevices(actor, {}), 403);
    const wildcard = setup([
      { capability: 'ict.*', organization_id: S1 },
      { capability: 'technician', organization_id: S1 },
    ]);
    await expectCode(
      wildcard.service.registerDevice(actor, registerBody()),
      403,
    );
  });

  it('refuses registration into a leaf the grant does not cover', async () => {
    const { service, state } = setup();
    await expectCode(
      service.registerDevice(actor, registerBody({ organization_id: S2 })),
      403,
    );
    expect(state.ict_devices).toHaveLength(0);
  });

  it('returns the uniform not-found for sibling-school, foreign-tenant and unknown ids', async () => {
    const { service, state } = setup();
    const sibling = randomUUID();
    const foreign = randomUUID();
    state.ict_devices.push(
      {
        id: sibling,
        tenant_id: TENANT,
        organization_id: S2,
        asset_tag: 'X1',
        type: 'pc',
        status: 'active',
        version: 1,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: foreign,
        tenant_id: OTHER_TENANT,
        organization_id: S1,
        asset_tag: 'X2',
        type: 'pc',
        status: 'active',
        version: 1,
        created_at: new Date(),
        updated_at: new Date(),
      },
    );
    const bodies = [sibling, foreign, randomUUID()].map((id) =>
      service.correctCustody(actor, id, {
        intent_id: randomUUID(),
        expected_version: 1,
        to_custodian_id: STAFF,
        reason: 'issue',
      }),
    );
    const errors = await Promise.all(
      bodies.map((p) =>
        p.then(
          () => null,
          (e: HttpException) => e,
        ),
      ),
    );
    const shapes = errors.map((e) =>
      JSON.stringify([e?.getStatus(), e?.getResponse()]),
    );
    expect(new Set(shapes).size).toBe(1);
    expect(errors[0]?.getStatus()).toBe(404);
    await expectCode(service.listCustodyEvents(actor, sibling, {}), 404);
  });

  it('refuses a learner or out-of-leaf custodian without an existence signal', async () => {
    const { service, state } = setup();
    await expectCode(
      service.registerDevice(actor, registerBody({ custodian_id: LEARNER })),
      404,
    );
    await expectCode(
      service.registerDevice(
        actor,
        registerBody({ custodian_id: randomUUID() }),
      ),
      404,
    );
    expect(state.ict_devices).toHaveLength(0);
  });

  it('writes the audit fact atomically with the effect, opaque ids only', async () => {
    const { service, state } = setup();
    const result = await service.registerDevice(actor, registerBody());
    expect(state.audit_logs).toHaveLength(1);
    const fact = state.audit_logs[0];
    expect(fact.resource_type).toBe('ict.device.registered');
    expect(fact.resource_id).toBe(result.device.id);
    expect(fact.school_id).toBe(S1);
    expect(JSON.stringify(fact.changes)).not.toContain('LAP-0001');
    expect(JSON.stringify(fact.changes)).not.toContain('Library');
  });

  it('rejects a duplicate asset tag in the tenant with a conflict and no partial effect', async () => {
    const { service, state } = setup();
    await service.registerDevice(actor, registerBody());
    await expectCode(service.registerDevice(actor, registerBody()), 409);
    expect(state.ict_devices).toHaveLength(1);
    expect(state.ict_device_custody_events).toHaveLength(1);
    expect(state.audit_logs).toHaveLength(1);
  });

  it('is not reachable under FIRST_SCHOOL_PORTAL_V1: every route answers 404 RELEASE.OPERATION.DISABLED', () => {
    const reflector = new Reflector();
    const guard = new IctDevicesReleaseGuard(reflector);
    const handlers = [
      'listDevices',
      'registerDevice',
      'correctCustody',
      'listCustodyEvents',
    ] as const;
    for (const name of handlers) {
      const handler = IctDevicesController.prototype[name];
      const context = {
        getHandler: () => handler,
        getClass: () => IctDevicesController,
      } as never;
      expect(
        reflector.getAllAndOverride(ICT_RELEASE_OPERATION_DISABLED_KEY, [
          handler,
          IctDevicesController,
        ]),
      ).toBe('BP-ICT-DEVICE-INVENTORY-001');
      let thrown: HttpException | null = null;
      try {
        guard.canActivate(context);
      } catch (e) {
        thrown = e as HttpException;
      }
      expect(thrown?.getStatus()).toBe(404);
      expect((thrown?.getResponse() as { code: string }).code).toBe(
        'RELEASE.OPERATION.DISABLED',
      );
    }
  });
});
