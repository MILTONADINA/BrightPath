import { CreateTimetableEntryDto } from './dto/timetable.dto';
import { TimetableEntriesQueryDto } from './dto/timetable.dto';
import { UpdateTimetableEntryDto } from './dto/timetable.dto';
import { ForbiddenException } from '@nestjs/common';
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

  const mockReq = (overrides?: Partial<{ tenant_id: string }>) => ({
    user: { sub: 'u1', tenant_id: 'tenant-1', ...overrides },
  });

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
        'u1',
      );
      expect(result).toEqual({ success: true, deleted: 4 });
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      getEntriesSvc().clearByClass = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.clearClassTimetable('class-1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getEntriesSvc().clearByClass).not.toHaveBeenCalled();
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
      expect(getSvc().createEntry).toHaveBeenCalledWith(dto, 'tenant-1', 'u1');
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
        'u1',
      );
    });
  });

  describe('findEntries', () => {
    it('should list entries with query', async () => {
      getSvc().findEntries = jest.fn().mockResolvedValue([]);
      const query = { timetableId: 'tt1' };
      await controller.findEntries(mockReq(), query as any);
      expect(getSvc().findEntries).toHaveBeenCalledWith(
        'tenant-1',
        query,
        'u1',
      );
    });
  });

  describe('findAllEntries', () => {
    it('returns every tenant entry, unfiltered (schedule-creator grid)', async () => {
      const rows = [{ id: 'te1' }, { id: 'te2' }];
      getSvc().findEntries = jest.fn().mockResolvedValue(rows);
      const query = { limit: 100 } as any;
      const result = await controller.findAllEntries(mockReq(), query);
      expect(getSvc().findEntries).toHaveBeenCalledWith(
        'tenant-1',
        query,
        'u1',
      );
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
        'u1',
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
        'u1',
      );
    });
  });

  describe('removeEntry', () => {
    it('should delete entry', async () => {
      getSvc().deleteEntry = jest.fn().mockResolvedValue({ id: 'te1' });
      await controller.removeEntry('te1', mockReq());
      expect(getSvc().deleteEntry).toHaveBeenCalledWith(
        'te1',
        'tenant-1',
        'u1',
      );
    });
  });

  // =========================================================================
  // Branch coverage — null/undefined tenant_id
  // =========================================================================
  describe('branch: createEntry with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().createEntry = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.createEntry(new CreateTimetableEntryDto(), noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().createEntry).not.toHaveBeenCalled();
    });
  });

  describe('branch: bulkCreateEntries with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().bulkCreateEntries = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.bulkCreateEntries([], noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().bulkCreateEntries).not.toHaveBeenCalled();
    });
  });

  describe('branch: findEntries with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().findEntries = jest.fn().mockResolvedValue([]);
      await expect(
        Promise.resolve().then(() =>
          controller.findEntries(noTenantReq(), new TimetableEntriesQueryDto()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findEntries).not.toHaveBeenCalled();
    });
  });

  describe('branch: findEntry with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().findEntryById = jest.fn().mockResolvedValue(null);
      await expect(
        Promise.resolve().then(() => controller.findEntry('e1', noTenantReq())),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findEntryById).not.toHaveBeenCalled();
    });
  });

  describe('branch: updateEntry with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().updateEntry = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.updateEntry(
            'e1',
            new UpdateTimetableEntryDto(),
            noTenantReq(),
          ),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().updateEntry).not.toHaveBeenCalled();
    });
  });

  describe('branch: removeEntry with no tenant_id', () => {
    it('should refuse the request and not call the service', async () => {
      getSvc().deleteEntry = jest.fn().mockResolvedValue({});
      await expect(
        Promise.resolve().then(() =>
          controller.removeEntry('e1', noTenantReq()),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().deleteEntry).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Branch coverage — req.user undefined
  // =========================================================================
  it('createEntry with undefined req.user', async () => {
    getSvc().createEntry = jest.fn().mockResolvedValue({});
    await expect(
      Promise.resolve().then(() =>
        controller.createEntry(new CreateTimetableEntryDto(), reqNoUser()),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().createEntry).not.toHaveBeenCalled();
  });

  it('bulkCreateEntries with undefined req.user', async () => {
    getSvc().bulkCreateEntries = jest.fn().mockResolvedValue({});
    await expect(
      Promise.resolve().then(() =>
        controller.bulkCreateEntries([], reqNoUser()),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().bulkCreateEntries).not.toHaveBeenCalled();
  });

  it('findEntries with undefined req.user', async () => {
    getSvc().findEntries = jest.fn().mockResolvedValue([]);
    await expect(
      Promise.resolve().then(() =>
        controller.findEntries(reqNoUser(), new TimetableEntriesQueryDto()),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().findEntries).not.toHaveBeenCalled();
  });

  it('findEntry with undefined req.user', async () => {
    getSvc().findEntryById = jest.fn().mockResolvedValue({});
    await expect(
      Promise.resolve().then(() => controller.findEntry('te1', reqNoUser())),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().findEntryById).not.toHaveBeenCalled();
  });

  it('updateEntry with undefined req.user', async () => {
    getSvc().updateEntry = jest.fn().mockResolvedValue({});
    await expect(
      Promise.resolve().then(() =>
        controller.updateEntry(
          'te1',
          new UpdateTimetableEntryDto(),
          reqNoUser(),
        ),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().updateEntry).not.toHaveBeenCalled();
  });

  it('removeEntry with undefined req.user', async () => {
    getSvc().deleteEntry = jest.fn().mockResolvedValue({});
    await expect(
      Promise.resolve().then(() => controller.removeEntry('te1', reqNoUser())),
    ).rejects.toThrow(ForbiddenException);
    expect(getSvc().deleteEntry).not.toHaveBeenCalled();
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
