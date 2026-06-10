import { Test, TestingModule } from '@nestjs/testing';
import { TvetLogbookEntriesController } from './tvet-logbook-entries.controller';
import { TvetLogbookEntriesService } from './tvet-logbook-entries.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('TvetLogbookEntriesController', () => {
  let controller: TvetLogbookEntriesController;
  let logbook: Record<string, jest.Mock>;

  beforeEach(async () => {
    logbook = {
      createLogbookEntry: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TvetLogbookEntriesController],
      providers: [
        { provide: TvetLogbookEntriesService, useValue: logbook },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TvetLogbookEntriesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('createLogbookEntry forwards JWT tenant and dto', () => {
    logbook.createLogbookEntry.mockReturnValue({ id: 'le-1' });
    const req = { user: { tenant_id: 't-1', sub: 'u-1' } } as never;
    const dto = { attachment_id: 'a-1', entry: 'Did X' } as never;
    controller.createLogbookEntry(dto, req);
    expect(logbook.createLogbookEntry).toHaveBeenCalledWith('t-1', dto);
  });

  it('createLogbookEntry defaults tenant to empty when JWT omits it', () => {
    logbook.createLogbookEntry.mockReturnValue({});
    const req = { user: { sub: 'u-2' } } as never;
    const dto = { attachment_id: 'a-2', entry: 'Did Y' } as never;
    controller.createLogbookEntry(dto, req);
    expect(logbook.createLogbookEntry).toHaveBeenCalledWith('', dto);
  });
});
