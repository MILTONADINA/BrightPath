import { Test, TestingModule } from '@nestjs/testing';
import { DataExportService } from './export.service';

describe('DataExportService', () => {
  let service: DataExportService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [DataExportService],
    }).compile();

    service = module.get<DataExportService>(DataExportService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('exportToCSV', () => {
    it('should export data to CSV format', () => {
      const data = [
        { name: 'John', age: 30 },
        { name: 'Jane', age: 25 },
      ];
      const columns = ['name', 'age'];

      const csv = service.exportToCSV(data, columns);

      expect(csv).toContain('name,age');
      expect(csv).toContain('John,30');
    });
  });
});
