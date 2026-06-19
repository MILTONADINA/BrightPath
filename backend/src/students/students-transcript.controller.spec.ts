import { Test, TestingModule } from '@nestjs/testing';
import { StudentsTranscriptController } from './students-transcript.controller';
import { StudentsTranscriptService } from './students-transcript.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('StudentsTranscriptController', () => {
  let controller: StudentsTranscriptController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      getInfo: jest.fn(),
      getHistory: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StudentsTranscriptController],
      providers: [{ provide: StudentsTranscriptService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(StudentsTranscriptController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('getInfo forwards student id and sub', () => {
    service.getInfo.mockReturnValue({ id: 's-1' });
    const req = { user: { sub: 'u-1' } } as never;
    controller.getInfo('s-1', req);
    expect(service.getInfo).toHaveBeenCalledWith('s-1', 'u-1');
  });

  it('getHistory forwards student id and sub', () => {
    service.getHistory.mockReturnValue([]);
    const req = { user: { sub: 'u-2' } } as never;
    controller.getHistory('s-2', req);
    expect(service.getHistory).toHaveBeenCalledWith('s-2', 'u-2');
  });
});
