import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ExportGradesController } from './export-grades.controller';
import { DataExportService } from './export.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('ExportGradesController', () => {
  let controller: ExportGradesController;
  let exportService: { exportGrades: jest.Mock };
  let supabase: { getClient: jest.Mock };
  let chain: { select: jest.Mock; eq: jest.Mock; is: jest.Mock };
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

  const buildReq = (tenantId: string | null = 'tenant-1') =>
    ({ user: { tenant_id: tenantId } }) as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    chain = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      is: jest.fn().mockReturnThis(),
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
    // Make the chain itself thenable so `await query` resolves to data/error
    (chain as any).then = (resolve: any) =>
      resolve({
        data: [
          {
            marks_obtained: 85,
            letter_grade: 'A',
            remarks: 'Great work',
            subjects: { name: 'Math' },
          },
        ],
        error: null,
      });

    await controller.exportGrades(
      'csv',
      'student-1',
      'term-1',
      buildReq(),
      res as any,
    );

    // Mandatory tenant scope is always applied first.
    expect(chain.eq).toHaveBeenCalledWith('tenant_id', 'tenant-1');
    expect(chain.eq).toHaveBeenCalledWith('student_id', 'student-1');
    expect(chain.eq).toHaveBeenCalledWith('term_id', 'term-1');
    // R19-03: tombstoned grades must never reach an official export.
    expect(chain.is).toHaveBeenCalledWith('deleted_at', null);
    expect(exportService.exportGrades).toHaveBeenCalledWith(
      [
        {
          subject_name: 'Math',
          score: 85,
          grade: 'A',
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

  it('fails closed with ForbiddenException when tenant context is missing', async () => {
    await expect(
      controller.exportGrades(
        'csv',
        'student-1',
        'term-1',
        buildReq(null),
        res as any,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    // Never run an unscoped query when tenant is missing.
    expect(supabase.getClient).not.toHaveBeenCalled();
    expect(exportService.exportGrades).not.toHaveBeenCalled();
  });

  it('throws a scrubbed InternalServerErrorException when supabase query errors (no raw leak)', async () => {
    (chain as any).then = (resolve: any) =>
      resolve({ data: null, error: { message: 'permission denied' } });

    await expect(
      controller.exportGrades(
        'csv',
        'student-1',
        'term-1',
        buildReq(),
        res as any,
      ),
    ).rejects.toBeInstanceOf(InternalServerErrorException);

    // The raw Supabase error message is never written to the response.
    expect(res.json).not.toHaveBeenCalled();
    expect(exportService.exportGrades).not.toHaveBeenCalled();
  });

  it('always applies the tenant_id filter even when query params are not provided', async () => {
    (chain as any).then = (resolve: any) => resolve({ data: [], error: null });

    await controller.exportGrades(
      'csv',
      undefined as any,
      undefined as any,
      buildReq(),
      res as any,
    );

    // tenant_id is mandatory; student_id/term_id are skipped when absent.
    expect(chain.eq).toHaveBeenCalledTimes(1);
    expect(chain.eq).toHaveBeenCalledWith('tenant_id', 'tenant-1');
    // The soft-delete filter is always applied, independent of query params.
    expect(chain.is).toHaveBeenCalledWith('deleted_at', null);
    expect(exportService.exportGrades).toHaveBeenCalledWith([], 'csv');
  });

  it('handles missing grade fields with N/A defaults', async () => {
    (chain as any).then = (resolve: any) =>
      resolve({
        data: [{ subjects: undefined }],
        error: null,
      });

    await controller.exportGrades('pdf', '', '', buildReq(), res as any);

    const flat = exportService.exportGrades.mock.calls[0][0][0];
    expect(flat.subject_name).toBe('N/A');
    expect(flat.score).toBe(0);
    expect(flat.grade).toBe('N/A');
    // teacher_name column dropped (grades row has no such field → was always N/A)
    expect(flat.teacher_name).toBeUndefined();
    expect(flat.comments).toBe('');
  });

  it('coerces non-string subject names via asString helper', async () => {
    (chain as any).then = (resolve: any) =>
      resolve({
        data: [{ subjects: { name: 42 }, marks_obtained: 70 }],
        error: null,
      });

    await controller.exportGrades('csv', '', '', buildReq(), res as any);
    const flat = exportService.exportGrades.mock.calls[0][0][0];
    expect(flat.subject_name).toBe('42');
  });

  it('returns N/A for object subject names that are not strings/numbers/booleans', async () => {
    (chain as any).then = (resolve: any) =>
      resolve({
        data: [{ subjects: { name: { nested: 'object' } } }],
        error: null,
      });

    await controller.exportGrades('csv', '', '', buildReq(), res as any);
    const flat = exportService.exportGrades.mock.calls[0][0][0];
    expect(flat.subject_name).toBe('N/A');
  });
});
