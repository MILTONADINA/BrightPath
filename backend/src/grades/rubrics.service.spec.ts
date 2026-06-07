import { Test, TestingModule } from '@nestjs/testing';
import { RubricsService } from './rubrics.service';

describe('RubricsService', () => {
  let service: RubricsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [RubricsService],
    }).compile();

    service = module.get<RubricsService>(RubricsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns an empty list (no backing table yet)', async () => {
    const result = await service.listRubrics('tenant-1');
    expect(result).toEqual([]);
  });

  it('returns an empty list when activeOnly is passed', async () => {
    const result = await service.listRubrics('tenant-1', true);
    expect(result).toEqual([]);
  });
});
