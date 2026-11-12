import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { MessagePrefsController } from './message-prefs.controller';
import { AdminTablesController } from './admin-tables.controller';
import { AdminTablesService } from './admin-tables.service';
import { MessageOptInsService } from './message-opt-ins.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { ROLES_KEY } from '../auth/roles.decorator';

// F-017 dedup: ExamSlotsController was deleted (it shadowed the role-gated
// ExamTimetableSlotsController) — its tests were removed here. The exam-slots
// read+write is covered by exams/exam-timetable-slots.controller.spec.ts.
describe('ExamsMessages controllers', () => {
  let prefs: MessagePrefsController;
  let admin: AdminTablesController;

  const adminTablesService = {
    getTable: jest.fn(),
    getPlatformTenants: jest.fn(),
  };
  const optInsService = { list: jest.fn(), upsert: jest.fn() };
  const prisma = {
    profiles: { findUnique: jest.fn() },
    sms_settings: { findFirst: jest.fn() },
    whatsapp_settings: { findFirst: jest.fn() },
    integration_settings: { findFirst: jest.fn() },
  };
  const req = { user: { sub: 'user-1' }, tenantId: 'tenant-authorized-tag' };

  beforeEach(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [MessagePrefsController, AdminTablesController],
      providers: [
        { provide: AdminTablesService, useValue: adminTablesService },
        { provide: MessageOptInsService, useValue: optInsService },
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    prefs = moduleRef.get(MessagePrefsController);
    admin = moduleRef.get(AdminTablesController);
    jest.clearAllMocks();
  });

  describe('MessagePrefsController', () => {
    it('returns non-secret configured channels for the caller tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-tag' });
      prisma.sms_settings.findFirst.mockResolvedValue({
        id: 'sms-tag',
        provider: 'africas-talking-tag',
        is_active: true,
      });
      prisma.whatsapp_settings.findFirst.mockResolvedValue(null);
      prisma.integration_settings.findFirst.mockResolvedValue(null);

      const channels = await prefs.listChannels({ sub: 'user-1' });

      expect(channels).toHaveLength(1);
      expect(channels[0]).toEqual({
        id: 'sms-tag',
        channel_type: 'sms',
        provider: 'africas-talking-tag',
        is_active: true,
      });
      expect(prisma.sms_settings.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-tag' },
        select: { id: true, provider: true, is_active: true },
      });
    });

    it('keeps a legitimate no-channel state distinct from a read failure', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-tag' });
      prisma.sms_settings.findFirst.mockResolvedValue(null);
      prisma.whatsapp_settings.findFirst.mockResolvedValue(null);
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      await expect(prefs.listChannels({ sub: 'user-1' })).resolves.toEqual([]);

      prisma.sms_settings.findFirst.mockRejectedValueOnce(
        new Error('channel-store-down-tag'),
      );
      await expect(prefs.listChannels({ sub: 'user-1' })).rejects.toThrow(
        'channel-store-down-tag',
      );
    });
    it('delegates opt-in list to the service for the caller’s own id', async () => {
      optInsService.list.mockResolvedValue([{ channel_type: 'sms' }]);
      const res = await prefs.listOptIns('user-1', { sub: 'user-1' });
      expect(optInsService.list).toHaveBeenCalledWith('user-1', 'user-1');
      expect(res).toEqual([{ channel_type: 'sms' }]);
    });
    it('rejects listing a peer’s opt-ins (IDOR)', () => {
      expect(() => prefs.listOptIns('user-9', { sub: 'user-1' })).toThrow(
        ForbiddenException,
      );
      expect(optInsService.list).not.toHaveBeenCalled();
    });
    it('delegates opt-in upsert to the service for the caller’s own id', async () => {
      optInsService.upsert.mockResolvedValue({ channel_type: 'sms' });
      await prefs.upsertOptIn(
        'user-1',
        { channelType: 'sms', optedIn: true },
        { sub: 'user-1' },
      );
      expect(optInsService.upsert).toHaveBeenCalledWith(
        'user-1',
        'user-1',
        'sms',
        true,
      );
    });
    it('rejects upserting a peer’s opt-ins (IDOR)', () => {
      expect(() =>
        prefs.upsertOptIn(
          'user-9',
          { channelType: 'sms', optedIn: true },
          { sub: 'user-1' },
        ),
      ).toThrow(ForbiddenException);
      expect(optInsService.upsert).not.toHaveBeenCalled();
    });
  });

  describe('AdminTablesController', () => {
    it('admits no route role (FR-002) while the handler still serves only the redacted tenant registry', async () => {
      adminTablesService.getPlatformTenants.mockResolvedValue({
        rows: [{ id: 'tenant-tag', name: 'Tagged School' }],
        total: 1,
      });
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        AdminTablesController.prototype.getTable,
      );
      // FR-002: database browser denied to the operator; RolesGuard fails
      // closed on the empty role list.
      expect(roles).toEqual([]);

      const result = await admin.getTable('tenants', {}, {
        user: { sub: 'platform-user' },
      } as never);
      expect(result.rows).not.toHaveLength(0);
      expect(adminTablesService.getPlatformTenants).toHaveBeenCalledWith({});
      expect(result.rows[0]).toMatchObject({ name: 'Tagged School' });
    });

    it('preserves tenant scoping when a platform caller browses another table', async () => {
      adminTablesService.getTable.mockResolvedValue({ rows: [], total: 0 });
      const query = { page: 2, pageSize: 10 };
      const result = await admin.getTable('students', query, req);
      expect(adminTablesService.getTable).toHaveBeenCalledWith(
        'tenant-authorized-tag',
        'students',
        query,
      );
      expect(result).toEqual({ rows: [], total: 0 });
    });

    it('does not fabricate an empty global result without selected tenant context', async () => {
      expect(() =>
        admin.getTable('students', {}, {
          user: { sub: 'platform-user' },
        } as never),
      ).toThrow(BadRequestException);
      expect(adminTablesService.getTable).not.toHaveBeenCalled();
    });
  });
});
