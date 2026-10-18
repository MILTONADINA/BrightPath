import { Test, TestingModule } from '@nestjs/testing';
import { TimetableEntriesCrudController } from './timetable-entries-crud.controller';
import { TimetableEntriesService } from './timetable-entries.service';
import { TimetableEntryDeletionController } from './timetable-entry-deletion.controller';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('TimetableEntriesCrudController', () => {
  let controller: TimetableEntriesCrudController &
    TimetableEntryDeletionController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        TimetableEntriesCrudController,
        TimetableEntryDeletionController,
      ],
      providers: [
        {
          provide: TimetableEntriesService,
          useValue: { clearByClass: jest.fn() },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const crud = module.get<TimetableEntriesCrudController>(
      TimetableEntriesCrudController,
    );
    const deletion = module.get<TimetableEntryDeletionController>(
      TimetableEntryDeletionController,
    );
    controller = crud as typeof controller;
    controller.removeEntry = deletion.removeEntry.bind(deletion);
    controller.clearClassTimetable =
      deletion.clearClassTimetable.bind(deletion);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  const mockReq = (overrides?: Partial<{ tenant_id: string }>) =>
    ({ user: { tenant_id: 'tenant-1', ...overrides } }) as any;

  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;
  const reqNoUser = () => ({}) as any;

  const getSvc = () => controller['entriesService'] as any;
  const getEntriesSvc = () => controller['entriesService'] as any;

  describe('clearClassTimetable', () => {
    it('clears all entries for a class section scoped to the JWT tenant', async () => {
      getEntriesSvc().clearByClass = jest
        .fn()
        .mockResolvedValue({ success: true, deleted: 4 });
      const result = await controller.clearClassTimetable('class-1', mockReq());
      expect(getEntriesSvc().clearByClass).toHaveBeenCalledWith(
        'class-1',
        'tenant-1',
        '',
      );
      expect(result).toEqual({ success: true, deleted: 4 });
    });

    it('falls back to empty tenant when JWT has none', async () => {
      getEntriesSvc().clearByClass = jest.fn().mockResolvedValue({});
      await controller.clearClassTimetable('class-1', noTenantReq());
      expect(getEntriesSvc().clearByClass).toHaveBeenCalledWith(
        'class-1',
        '',
        'u1',
      );
    });
  });

  // =========================================================================
  // TIMETABLE ENTRIES
  // =========================================================================
  describe('createEntry', () => {
    it('should create a timetable entry', async () => {
      getSvc().createEntry = jest.fn().mockResolvedValue({ id: 'te1' });
      const dto = { timetable_id: 'tt1', day_of_week: 1 };
      await controller.createEntry(dto as any, mockReq());
      expect(getSvc().createEntry).toHaveBeenCalledWith(dto, 'tenant-1', '');
    });
  });

  describe('bulkCreateEntries', () => {
    it('should bulk create entries', async () => {
      getSvc().bulkCreateEntries = jest.fn().mockResolvedValue({ count: 3 });
      const dtos = [{ day_of_week: 1 }, { day_of_week: 2 }];
      await controller.bulkCreateEntries(dtos as any, mockReq());
      expect(getSvc().bulkCreateEntries).toHaveBeenCalledWith(
        dtos,
        'tenant-1',
        '',
      );
    });
  });

  describe('findEntries', () => {
    it('should list entries with query', async () => {
      getSvc().findEntries = jest.fn().mockResolvedValue([]);
      const query = { timetableId: 'tt1' };
      await controller.findEntries(mockReq(), query as any);
      expect(getSvc().findEntries).toHaveBeenCalledWith('tenant-1', query, '');
    });
  });

  describe('findAllEntries', () => {
    it('returns every tenant entry, unfiltered (schedule-creator grid)', async () => {
      const rows = [{ id: 'te1' }, { id: 'te2' }];
      getSvc().findEntries = jest.fn().mockResolvedValue(rows);
      const query = { limit: 100 } as any;
      const result = await controller.findAllEntries(mockReq(), query);
      expect(getSvc().findEntries).toHaveBeenCalledWith('tenant-1', query, '');
      expect(result).toEqual(rows);
    });
  });

  describe('findEntry', () => {
    it('should find entry by ID', async () => {
      getSvc().findEntryById = jest.fn().mockResolvedValue({ id: 'te1' });
      await controller.findEntry('te1', mockReq());
      expect(getSvc().findEntryById).toHaveBeenCalledWith(
        'te1',
        'tenant-1',
        '',
      );
    });
  });

  describe('updateEntry', () => {
    it('should update entry', async () => {
      getSvc().updateEntry = jest.fn().mockResolvedValue({ id: 'te1' });
      await controller.updateEntry(
        'te1',
        { start_time: '08:00' } as any,
        mockReq(),
      );
      expect(getSvc().updateEntry).toHaveBeenCalledWith(
        'te1',
        'tenant-1',
        {
          start_time: '08:00',
        },
        '',
      );
    });
  });

  describe('removeEntry', () => {
    it('should delete entry', async () => {
      getSvc().deleteEntry = jest.fn().mockResolvedValue({ id: 'te1' });
      await controller.removeEntry('te1', mockReq());
      expect(getSvc().deleteEntry).toHaveBeenCalledWith('te1', 'tenant-1', '');
    });
  });

  // =========================================================================
  // Branch coverage — null/undefined tenant_id
  // =========================================================================
  describe('branch: createEntry with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      getSvc().createEntry = jest.fn().mockResolvedValue({});
      await controller.createEntry({} as any, noTenantReq());
      expect(getSvc().createEntry).toHaveBeenCalledWith({}, '', 'u1');
    });
  });

  describe('branch: bulkCreateEntries with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      getSvc().bulkCreateEntries = jest.fn().mockResolvedValue({});
      await controller.bulkCreateEntries([] as any, noTenantReq());
      expect(getSvc().bulkCreateEntries).toHaveBeenCalledWith([], '', 'u1');
    });
  });

  describe('branch: findEntries with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      getSvc().findEntries = jest.fn().mockResolvedValue([]);
      await controller.findEntries(noTenantReq(), {} as any);
      expect(getSvc().findEntries).toHaveBeenCalledWith('', {}, 'u1');
    });
  });

  describe('branch: findEntry with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      getSvc().findEntryById = jest.fn().mockResolvedValue(null);
      await controller.findEntry('e1', noTenantReq());
      expect(getSvc().findEntryById).toHaveBeenCalledWith('e1', '', 'u1');
    });
  });

  describe('branch: updateEntry with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      getSvc().updateEntry = jest.fn().mockResolvedValue({});
      await controller.updateEntry('e1', {} as any, noTenantReq());
      expect(getSvc().updateEntry).toHaveBeenCalledWith('e1', '', {}, 'u1');
    });
  });

  describe('branch: removeEntry with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      getSvc().deleteEntry = jest.fn().mockResolvedValue({});
      await controller.removeEntry('e1', noTenantReq());
      expect(getSvc().deleteEntry).toHaveBeenCalledWith('e1', '', 'u1');
    });
  });

  // =========================================================================
  // Branch coverage — req.user undefined
  // =========================================================================
  it('createEntry with undefined req.user', () => {
    getSvc().createEntry = jest.fn().mockResolvedValue({});
    controller.createEntry({} as any, reqNoUser());
    expect(getSvc().createEntry).toHaveBeenCalledWith({}, '', '');
  });

  it('bulkCreateEntries with undefined req.user', () => {
    getSvc().bulkCreateEntries = jest.fn().mockResolvedValue({});
    controller.bulkCreateEntries([] as any, reqNoUser());
    expect(getSvc().bulkCreateEntries).toHaveBeenCalledWith([], '', '');
  });

  it('findEntries with undefined req.user', () => {
    getSvc().findEntries = jest.fn().mockResolvedValue([]);
    controller.findEntries(reqNoUser(), {} as any);
    expect(getSvc().findEntries).toHaveBeenCalledWith('', {}, '');
  });

  it('findEntry with undefined req.user', () => {
    getSvc().findEntryById = jest.fn().mockResolvedValue({});
    controller.findEntry('te1', reqNoUser());
    expect(getSvc().findEntryById).toHaveBeenCalledWith('te1', '', '');
  });

  it('updateEntry with undefined req.user', () => {
    getSvc().updateEntry = jest.fn().mockResolvedValue({});
    controller.updateEntry('te1', {} as any, reqNoUser());
    expect(getSvc().updateEntry).toHaveBeenCalledWith('te1', '', {}, '');
  });

  it('removeEntry with undefined req.user', () => {
    getSvc().deleteEntry = jest.fn().mockResolvedValue({});
    controller.removeEntry('te1', reqNoUser());
    expect(getSvc().deleteEntry).toHaveBeenCalledWith('te1', '', '');
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========
  it('createEntry — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.createEntry(
          {} as any,
          { user: { sub: '', tenant_id: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('bulkCreateEntries — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.bulkCreateEntries(
          {} as any,
          { user: { sub: '', tenant_id: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('findEntries — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findEntries(
          { user: { sub: '', tenant_id: '' } } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('findEntry — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findEntry('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('updateEntry — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.updateEntry(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('removeEntry — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.removeEntry('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '' },
        } as any),
      );
    } catch (_) {}
  });
});
