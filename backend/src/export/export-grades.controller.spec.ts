import { Test, TestingModule } from '@nestjs/testing';
import { ExportGradesController } from './export-grades.controller';
import { DataExportService } from './export.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('ExportGradesController', () => {
  let controller: ExportGradesController;
  let exportService: { exportGrades: jest.Mock };
  let supabase: { getClient: jest.Mock };
  let chain: { select: jest.Mock; eq: jest.Mock };
  let res: {
    status: jest.Mock;
    json: jest.Mock;
    setHeader: jest.Mock;
    send: jest.Mock;
  };

  const buildRes = () => {
    const r: any = {};
    r.status = jest.fn().mockReturnValue(r);
    r.json = jest.fn().mockReturnValue(r);
    r.setHeader = jest.fn();
    r.send = jest.fn();
    return r;
  };

  beforeEach(async () => {
    chain = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
    } as any;
    Object.assign(chain, {
      then: undefined, // PostgREST chains await directly
    });
    const fromBuilder = {
      select: jest.fn().mockReturnValue(chain),
    };
    supabase = {
      getClient: jest
        .fn()
        .mockReturnValue({ from: jest.fn().mockReturnValue(fromBuilder) }),
    };
    exportService = {
      exportGrades: jest.fn().mockResolvedValue({
        data: Buffer.from('csv-bytes'),
        mimeType: 'text/csv',
        extension: 'csv',
      }),
    };
    res = buildRes();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ExportGradesController],
      providers: [
        { provide: DataExportService, useValue: exportService },
        { provide: SupabaseService, useValue: supabase },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ExportGradesController);
  });

  it('exports grades and writes the response with correct headers', async () => {
    // Drive the chain: it should resolve to { data, error }
    chain.eq.mockReturnValueOnce(chain); // studentId.eq
    chain.eq.mockReturnValueOnce(chain); // termId.eq
    // Make the chain itself thenable so `await query` resolves to data/error
    (chain as any).then = (resolve: any) =>
      resolve({
        data: [
          {
            marks_obtained: 85,
            grade: 'A',
            teacher_name: 'Mr. T',
            remarks: 'Great work',
            subjects: { name: 'Math' },
          },
        ],
        error: null,
      });

    await controller.exportGrades('csv', 'student-1', 'term-1', res as any);

    expect(exportService.exportGrades).toHaveBeenCalledWith(
      [
        {
          subject_name: 'Math',
          score: 85,
          grade: 'A',
          teacher_name: 'Mr. T',
          comments: 'Great work',
        },
      ],
      'csv',
    );
    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'text/csv');
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      expect.stringMatching(/attachment; filename=grades-\d+\.csv/),
    );
    expect(res.send).toHaveBeenCalledWith(Buffer.from('csv-bytes'));
  });

  it('returns 500 when supabase query errors', async () => {
    (chain as any).then = (resolve: any) =>
      resolve({ data: null, error: { message: 'permission denied' } });

    await controller.exportGrades('csv', 'student-1', 'term-1', res as any);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'permission denied' });
    expect(exportService.exportGrades).not.toHaveBeenCalled();
  });

  it('skips eq filters when query params are not provided', async () => {
    (chain as any).then = (resolve: any) => resolve({ data: [], error: null });

    await controller.exportGrades(
      'csv',
      undefined as any,
      undefined as any,
      res as any,
    );

    expect(chain.eq).not.toHaveBeenCalled();
    expect(exportService.exportGrades).toHaveBeenCalledWith([], 'csv');
  });

  it('handles missing grade fields with N/A defaults', async () => {
    (chain as any).then = (resolve: any) =>
      resolve({
        data: [{ subjects: undefined }],
        error: null,
      });

    await controller.exportGrades('pdf', '', '', res as any);

    const flat = exportService.exportGrades.mock.calls[0][0][0];
    expect(flat.subject_name).toBe('N/A');
    expect(flat.score).toBe(0);
    expect(flat.grade).toBe('N/A');
    expect(flat.teacher_name).toBe('N/A');
    expect(flat.comments).toBe('');
  });

  it('coerces non-string subject names via asString helper', async () => {
    (chain as any).then = (resolve: any) =>
      resolve({
        data: [{ subjects: { name: 42 }, marks_obtained: 70 }],
        error: null,
      });

    await controller.exportGrades('csv', '', '', res as any);
    const flat = exportService.exportGrades.mock.calls[0][0][0];
    expect(flat.subject_name).toBe('42');
  });

  it('returns N/A for object subject names that are not strings/numbers/booleans', async () => {
    (chain as any).then = (resolve: any) =>
      resolve({
        data: [{ subjects: { name: { nested: 'object' } } }],
        error: null,
      });

    await controller.exportGrades('csv', '', '', res as any);
    const flat = exportService.exportGrades.mock.calls[0][0][0];
    expect(flat.subject_name).toBe('N/A');
  });
});
