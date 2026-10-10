import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { StaffByUserController } from './staff-by-user.controller';
import { StaffByUserService } from './staff-by-user.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { APP_ROLES } from '../auth/app-roles';
import { BadRequestException, ParseUUIDPipe } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { randomUUID } from 'node:crypto';
import { StaffController } from './staff.controller';
import { StaffHodController } from './staff-hod.controller';
import { WorkAndLeaveController } from './work-and-leave.controller';
import * as D from './dto/work-and-leave.dto';
import { WL_CODES } from '../common/graph-work-and-leave-policy-helper';
import {
  ADMIN,
  O1,
  actor,
  createWorld,
  refused,
  routeLines,
  validates,
} from '../../test/support/work-and-leave-memory-db';

describe('StaffByUserController', () => {
  let controller: StaffByUserController;

  const staffByUser = { findByUserId: jest.fn(), listTeachers: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StaffByUserController],
      providers: [{ provide: StaffByUserService, useValue: staffByUser }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(StaffByUserController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates a SELF lookup with userId and the caller tenant', async () => {
    staffByUser.findByUserId.mockResolvedValue({ id: 'staff-1' });
    // userId === user.sub → self lookup, allowed for any role.
    const req = { user: { sub: 'u-1', tenant_id: 't-1' } } as any;
    expect(await controller.findByUserId('u-1', req)).toEqual({
      id: 'staff-1',
    });
    expect(staffByUser.findByUserId).toHaveBeenCalledWith('u-1', 't-1');
  });

  it('defaults tenant to empty string when missing on a self lookup', async () => {
    staffByUser.findByUserId.mockResolvedValue(null);
    const req = { user: { sub: 'u-1' } } as any;
    expect(await controller.findByUserId('u-1', req)).toBeNull();
    expect(staffByUser.findByUserId).toHaveBeenCalledWith('u-1', '');
  });

  it('allows a privileged (ADMIN) role to resolve ANOTHER user', async () => {
    staffByUser.findByUserId.mockResolvedValue({ id: 'staff-2' });
    const req = {
      user: { sub: 'caller', tenant_id: 't-1' },
      userRoles: [APP_ROLES.ADMIN],
    } as any;
    expect(await controller.findByUserId('u-2', req)).toEqual({
      id: 'staff-2',
    });
    expect(staffByUser.findByUserId).toHaveBeenCalledWith('u-2', 't-1');
  });

  it('IDOR: a plain TEACHER cannot resolve ANOTHER user’s staff record', async () => {
    const req = {
      user: { sub: 'caller', tenant_id: 't-1' },
      userRoles: [APP_ROLES.TEACHER],
    } as any;
    expect(() => controller.findByUserId('u-2', req)).toThrow(
      ForbiddenException,
    );
    expect(staffByUser.findByUserId).not.toHaveBeenCalled();
  });

  it('IDOR: a HOD with no privileged role cannot resolve another user', async () => {
    const req = {
      user: { sub: 'caller', tenant_id: 't-1' },
      userRoles: [APP_ROLES.HOD],
    } as any;
    expect(() => controller.findByUserId('u-2', req)).toThrow(
      ForbiddenException,
    );
    expect(staffByUser.findByUserId).not.toHaveBeenCalled();
  });

  it('listTeachers delegates with the caller tenant from the JWT', async () => {
    staffByUser.listTeachers.mockResolvedValue([
      { id: 'u-9', full_name: 'Ada' },
    ]);
    const req = { user: { sub: 'caller', tenant_id: 't-1' } } as any;
    expect(await controller.listTeachers(req)).toEqual([
      { id: 'u-9', full_name: 'Ada' },
    ]);
    expect(staffByUser.listTeachers).toHaveBeenCalledWith('t-1');
  });

  it('listTeachers defaults tenant to empty string when missing', async () => {
    staffByUser.listTeachers.mockResolvedValue([]);
    const req = { user: { sub: 'caller' } } as any;
    expect(await controller.listTeachers(req)).toEqual([]);
    expect(staffByUser.listTeachers).toHaveBeenCalledWith('');
  });
});

describe('graph-work-and-leave D3 contract', () => {
  const routes = () =>
    routeLines(
      StaffByUserController,
      StaffController,
      StaffHodController,
      WorkAndLeaveController,
    );
  /** The pipe Nest runs on the `userId` route parameter of the identity lookup. */
  const userIdPipe = (): ParseUUIDPipe => {
    const args = Reflect.getMetadata(
      ROUTE_ARGS_METADATA,
      StaffByUserController,
      'findByUserId',
    ) as Record<string, { pipes?: Array<new () => ParseUUIDPipe> }>;
    const Pipe = Object.values(args).flatMap((a) => a.pipes ?? [])[0];
    return new Pipe();
  };

  it('BP-EMPLOYMENT-CLOCK-CARD-AC-001 A reassigned or duplicated card cannot clock another employee', async () => {
    // No card-event operation exists: card capture is not admitted here.
    expect(routes().filter((r) => /card|rfid|badge/i.test(r))).toEqual([]);
    // Capture settings name the channel, and an unbuilt channel has no success path.
    expect(D.CAPTURE_CHANNEL_VALUES).toContain('CARD');
    const w = createWorld();
    await refused(
      () =>
        w.wl.capability(
          'CARD',
          { organization_id: O1, enabled: true },
          actor(ADMIN),
        ),
      422,
      WL_CODES.NOT_BUILT,
    );
    // The identity lookup takes only an authenticated user UUID, so a card
    // number cannot select (or clock) another employee.
    await expect(
      userIdPipe().transform('CARD-0042', { type: 'param' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      userIdPipe().transform(randomUUID(), { type: 'param' }),
    ).resolves.toBeDefined();
    // And another user can be resolved only by an HR-equivalent role (no IDOR).
    const staffByUser = { findByUserId: jest.fn(), listTeachers: jest.fn() };
    const controller = new StaffByUserController(staffByUser as never);
    expect(() =>
      controller.findByUserId(randomUUID(), {
        user: { sub: 'someone-else', tenant_id: 't-1' },
        userRoles: [APP_ROLES.TEACHER],
      } as never),
    ).toThrow(ForbiddenException);
  });

  it('BP-EMPLOYMENT-CLOCK-QR-AC-001 A copied or replayed QR creates no trusted clock event', async () => {
    // No QR-scan operation exists: QR capture is not admitted here.
    expect(routes().filter((r) => /\bqr\b|scan/i.test(r))).toEqual([]);
    expect(D.CAPTURE_CHANNEL_VALUES).toContain('QR');
    const w = createWorld();
    await refused(
      () =>
        w.wl.capability(
          'QR',
          { organization_id: O1, enabled: true },
          actor(ADMIN),
        ),
      422,
      WL_CODES.NOT_BUILT,
    );
    // An attendance entry cannot be QR-origin, and cannot carry a scan token,
    // a device binding or a replay hash: those would be the trusted fields.
    const entry = {
      observed_at: '2026-03-09T07:55:00Z',
      uncertainty_seconds: 300,
      intent_id: randomUUID(),
    };
    await expect(validates(D.ManualEntryDto, entry)).resolves.toBeDefined();
    for (const forged of [
      { source: 'QR' },
      { token_hash: 'h1' },
      { device_id: 'dev-1' },
      { qr: 'payload' },
    ]) {
      await expect(
        validates(D.ManualEntryDto, { ...entry, ...forged }),
      ).rejects.toBeDefined();
    }
  });
});
