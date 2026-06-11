import { Test, TestingModule } from '@nestjs/testing';
import { MessagePrefsController } from './message-prefs.controller';
import { AdminTablesController } from './admin-tables.controller';
import { AdminTablesService } from './admin-tables.service';
import { MessageOptInsService } from './message-opt-ins.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

// F-017 dedup: ExamSlotsController was deleted (it shadowed the role-gated
// ExamTimetableSlotsController) — its tests were removed here. The exam-slots
// read+write is covered by exams/exam-timetable-slots.controller.spec.ts.
describe('ExamsMessages controllers', () => {
  let prefs: MessagePrefsController;
  let admin: AdminTablesController;

  const adminTablesService = { getTable: jest.fn() };
  const optInsService = { list: jest.fn(), upsert: jest.fn() };
  const req = { user: { sub: 'user-1' } };

  beforeEach(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [MessagePrefsController, AdminTablesController],
      providers: [
        { provide: AdminTablesService, useValue: adminTablesService },
        { provide: MessageOptInsService, useValue: optInsService },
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
    it('returns empty channels', () => {
      expect(prefs.listChannels()).toEqual([]);
    });
    it('delegates opt-in list to the service', async () => {
      optInsService.list.mockResolvedValue([{ channel_type: 'sms' }]);
      const res = await prefs.listOptIns('user-9', { sub: 'user-1' });
      expect(optInsService.list).toHaveBeenCalledWith('user-1', 'user-9');
      expect(res).toEqual([{ channel_type: 'sms' }]);
    });
    it('delegates opt-in upsert to the service', async () => {
      optInsService.upsert.mockResolvedValue({ channel_type: 'sms' });
      await prefs.upsertOptIn(
        'user-9',
        { channelType: 'sms', optedIn: true },
        { sub: 'user-1' },
      );
      expect(optInsService.upsert).toHaveBeenCalledWith(
        'user-1',
        'user-9',
        'sms',
        true,
      );
    });
  });

  describe('AdminTablesController', () => {
    it('delegates to the service with the caller sub, table and query', async () => {
      adminTablesService.getTable.mockResolvedValue({ rows: [], total: 0 });
      const query = { page: 2, pageSize: 10 };
      const result = await admin.getTable('students', query, req);
      expect(adminTablesService.getTable).toHaveBeenCalledWith(
        'user-1',
        'students',
        query,
      );
      expect(result).toEqual({ rows: [], total: 0 });
    });
  });
});
