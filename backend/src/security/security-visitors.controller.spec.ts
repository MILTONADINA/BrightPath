import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { SecurityVisitorsController } from './security-visitors.controller';
import { SecurityVisitorsWriteService } from './security-visitors-write.service';
import { SecurityOnpremService } from './security-onprem.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  SECURITY_CAPABILITY_KEY,
  SecurityOperationsCapabilityGuard,
  type SecurityCapabilityGrantSource,
} from '../security-ops/security-operations-capability.guard';

const HANDLERS = [
  'getVisitors',
  'getCurrentVisitors',
  'checkIn',
  'checkOut',
] as const;

function contextFor(handler: string): ExecutionContext {
  return {
    getHandler: () =>
      (
        SecurityVisitorsController.prototype as unknown as Record<
          string,
          object
        >
      )[handler],
    getClass: () => SecurityVisitorsController,
    switchToHttp: () => ({
      getRequest: () => ({ user: { sub: 'guard-1', tenant_id: 'tenant-1' } }),
    }),
  } as unknown as ExecutionContext;
}

const grants = (...caps: string[]): SecurityCapabilityGrantSource => ({
  grantedCapabilities: async () => caps as never,
});

describe('SecurityVisitorsController (legacy visitor log, feature 33)', () => {
  let controller: SecurityVisitorsController;
  const service = {
    checkIn: jest
      .fn()
      .mockRejectedValue({ code: 'SECURITY.VISITOR.LEGACY_WRITE_RETIRED' }),
    checkOut: jest
      .fn()
      .mockRejectedValue({ code: 'SECURITY.VISITOR.LEGACY_WRITE_RETIRED' }),
  };
  const onprem = {
    listVisitors: jest.fn().mockResolvedValue([]),
    listCurrentVisitors: jest.fn().mockResolvedValue([]),
  };
  const req = { user: { sub: 'caller-1', tenant_id: 'tenant-1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SecurityVisitorsController],
      providers: [
        { provide: SecurityVisitorsWriteService, useValue: service },
        { provide: SecurityOnpremService, useValue: onprem },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SecurityOperationsCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(SecurityVisitorsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-007: every legacy visitor route requires security.visitor.record and no role gate', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      SecurityVisitorsController,
    ) as unknown[];
    expect(guards).toContain(SecurityOperationsCapabilityGuard);
    expect(guards).not.toContain(RolesGuard);
    for (const handler of HANDLERS) {
      const fn = (
        SecurityVisitorsController.prototype as unknown as Record<
          string,
          object
        >
      )[handler];
      expect(Reflect.getMetadata(SECURITY_CAPABILITY_KEY, fn)).toEqual([
        'security.visitor.record',
      ]);
    }
  });

  it('FR-007: a round-only principal is denied every legacy visitor route', async () => {
    const guard = new SecurityOperationsCapabilityGuard(
      new Reflector(),
      grants('security.round.record'),
    );
    for (const handler of HANDLERS) {
      await expect(
        guard.canActivate(contextFor(handler)),
      ).rejects.toMatchObject({
        code: 'SECURITY.CAPABILITY.REQUIRED',
      });
    }
  });

  it('FR-007: incident and work-order capabilities do not open the visitor log either', async () => {
    const guard = new SecurityOperationsCapabilityGuard(
      new Reflector(),
      grants(
        'security.incident.record',
        'security.incident.review',
        'facility.workorder.manage',
      ),
    );
    await expect(
      guard.canActivate(contextFor('getVisitors')),
    ).rejects.toMatchObject({
      code: 'SECURITY.CAPABILITY.REQUIRED',
    });
  });

  it('FR-007: deny-by-default with no grant source bound (OWNER-GRANT-001)', async () => {
    const guard = new SecurityOperationsCapabilityGuard(new Reflector());
    for (const handler of HANDLERS) {
      await expect(
        guard.canActivate(contextFor(handler)),
      ).rejects.toMatchObject({
        code: 'SECURITY.CAPABILITY.REQUIRED',
      });
    }
  });

  it('FR-007: the visitor capability holder passes the gate', async () => {
    const guard = new SecurityOperationsCapabilityGuard(
      new Reflector(),
      grants('security.visitor.record'),
    );
    await expect(guard.canActivate(contextFor('getVisitors'))).resolves.toBe(
      true,
    );
  });

  it('FR-013: getVisitors forwards the verified principal, search and limit', async () => {
    await controller.getVisitors(req, { search: 'Jane', limit: 10 });
    expect(onprem.listVisitors).toHaveBeenCalledWith(
      { sub: 'caller-1', tenant_id: 'tenant-1' },
      'Jane',
      10,
    );
  });

  it('FR-013: getVisitors defaults the bounded limit to 50', async () => {
    await controller.getVisitors(req, {});
    expect(onprem.listVisitors).toHaveBeenCalledWith(
      { sub: 'caller-1', tenant_id: 'tenant-1' },
      undefined,
      50,
    );
  });

  it('getCurrentVisitors forwards the verified principal', async () => {
    await controller.getCurrentVisitors(req);
    expect(onprem.listCurrentVisitors).toHaveBeenCalledWith({
      sub: 'caller-1',
      tenant_id: 'tenant-1',
    });
  });

  it('FR-014: legacy check-in is refused and grants nothing', async () => {
    const dto = { visitor_name: 'Jane', purpose: 'meeting' };
    await expect(controller.checkIn(req, dto)).rejects.toMatchObject({
      code: 'SECURITY.VISITOR.LEGACY_WRITE_RETIRED',
    });
    expect(service.checkIn).toHaveBeenCalledWith('caller-1', dto);
  });

  it('FR-015: legacy check-out is refused (history is never rewritten)', async () => {
    await expect(controller.checkOut(req, 'v-1')).rejects.toMatchObject({
      code: 'SECURITY.VISITOR.LEGACY_WRITE_RETIRED',
    });
    expect(service.checkOut).toHaveBeenCalledWith('caller-1', 'v-1');
  });
});
