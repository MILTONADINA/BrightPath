import { Test, TestingModule } from '@nestjs/testing';
import { TertiaryExamsController } from './tertiary-exams.controller';
import { ExamSlotsController } from './exam-slots.controller';
import { MessagePrefsController } from './message-prefs.controller';
import { AdminTablesController } from './admin-tables.controller';
import { ExamSlotsService } from './exam-slots.service';
import { AdminTablesService } from './admin-tables.service';
import { MessageOptInsService } from './message-opt-ins.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('ExamsMessages controllers', () => {
  let tertiary: TertiaryExamsController;
  let slots: ExamSlotsController;
  let prefs: MessagePrefsController;
  let admin: AdminTablesController;

  const examSlotsService = { listSlots: jest.fn() };
  const adminTablesService = { getTable: jest.fn() };
  const optInsService = { list: jest.fn(), upsert: jest.fn() };
  const req = { user: { sub: 'user-1' } };

  beforeEach(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [
        TertiaryExamsController,
        ExamSlotsController,
        MessagePrefsController,
        AdminTablesController,
      ],
      providers: [
        { provide: ExamSlotsService, useValue: examSlotsService },
        { provide: AdminTablesService, useValue: adminTablesService },
        { provide: MessageOptInsService, useValue: optInsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    tertiary = moduleRef.get(TertiaryExamsController);
    slots = moduleRef.get(ExamSlotsController);
    prefs = moduleRef.get(MessagePrefsController);
    admin = moduleRef.get(AdminTablesController);
    jest.clearAllMocks();
  });

  describe('TertiaryExamsController', () => {
    it('returns empty periods', () => {
      expect(tertiary.listPeriods()).toEqual([]);
    });
    it('returns empty timetable', () => {
      expect(tertiary.listTimetable()).toEqual([]);
    });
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

  describe('ExamSlotsController', () => {
    it('delegates to the service with the caller sub and term', async () => {
      examSlotsService.listSlots.mockResolvedValue([{ id: 'slot-1' }]);
      const result = await slots.listSlots({ term_id: 'term-1' }, req);
      expect(examSlotsService.listSlots).toHaveBeenCalledWith(
        'user-1',
        'term-1',
      );
      expect(result).toEqual([{ id: 'slot-1' }]);
    });

    it('passes undefined term when not provided', async () => {
      examSlotsService.listSlots.mockResolvedValue([]);
      await slots.listSlots({}, req);
      expect(examSlotsService.listSlots).toHaveBeenCalledWith(
        'user-1',
        undefined,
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
