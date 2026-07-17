import { Test, TestingModule } from '@nestjs/testing';
import { InternalServerErrorException } from '@nestjs/common';
import { ExportStudentsController } from './export-students.controller';
import { DataExportService } from './export.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('ExportStudentsController', () => {
  let controller: ExportStudentsController;
  let exportService: { exportStudents: jest.Mock };
  let supabase: { getClient: jest.Mock };
  let chain: any;
  let res: any;

  const buildRes = () => {
    const r: any = {};
    r.status = jest.fn().mockReturnValue(r);
    r.json = jest.fn().mockReturnValue(r);
    r.setHeader = jest.fn();
    r.send = jest.fn();
    return r;
  };

  const req = (tenantId = 'tenant-1') =>
    ({ user: { sub: 'u1', tenant_id: tenantId } }) as any;

  beforeEach(async () => {
    chain = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      is: jest.fn().mockReturnThis(),
    };
    supabase = {
      getClient: jest.fn().mockReturnValue({
        from: jest.fn().mockReturnValue(chain),
      }),
    };
    exportService = {
      exportStudents: jest.fn().mockResolvedValue({
        data: Buffer.from('csv'),
        mimeType: 'text/csv',
        extension: 'csv',
      }),
    };
    res = buildRes();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ExportStudentsController],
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
    controller = module.get(ExportStudentsController);
  });

  it('exports students and writes correct response headers', async () => {
    chain.is.mockResolvedValue({
      data: [
        {
          admission_number: 'ADM001',
          first_name: 'Ada',
          last_name: 'Lovelace',
          current_status: 'enrolled',
          profiles: { full_name: 'Ada Lovelace' },
          student_enrollments: [
            {
              status: 'enrolled',
              enrollment_date: '2026-01-15',
              grade_levels: { name: 'Grade 1' },
            },
          ],
        },
      ],
      error: null,
    });

    await controller.exportStudents('csv', req(), res);

    expect(exportService.exportStudents).toHaveBeenCalledWith(
      [
        {
          admission_number: 'ADM001',
          first_name: 'Ada',
          last_name: 'Lovelace',
          grade_level: 'Grade 1',
          current_status: 'enrolled',
          enrollment_date: '2026-01-15',
        },
      ],
      'csv',
    );
    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'text/csv');
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      expect.stringMatching(/attachment; filename=students-\d+\.csv/),
    );
    expect(res.send).toHaveBeenCalled();
  });

  it('skips a soft-deleted enrollment (does not export its stale grade level)', async () => {
    // DELETE /enrollments/:id sets deleted_at but leaves status 'enrolled', so a
    // tombstoned row still matches ENROLLED_STATUSES — the export must ignore it
    // and use the live enrollment's grade level, not the deleted one's.
    chain.is.mockResolvedValue({
      data: [
        {
          admission_number: 'ADM002',
          first_name: 'Grace',
          last_name: 'Hopper',
          current_status: 'enrolled',
          profiles: { full_name: 'Grace Hopper' },
          student_enrollments: [
            {
              status: 'enrolled',
              deleted_at: '2026-02-01T00:00:00Z', // tombstoned — must be skipped
              enrollment_date: '2026-01-01',
              grade_levels: { name: 'Grade 5 (OLD)' },
            },
            {
              status: 'enrolled',
              deleted_at: null,
              enrollment_date: '2026-03-01',
              grade_levels: { name: 'Grade 6' },
            },
          ],
        },
      ],
      error: null,
    });

    await controller.exportStudents('csv', req(), res);

    expect(exportService.exportStudents).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          grade_level: 'Grade 6',
          enrollment_date: '2026-03-01',
        }),
      ],
      'csv',
    );
  });

  it('throws a scrubbed 500 without leaking the supabase error message', async () => {
    chain.is.mockResolvedValue({
      data: null,
      error: { message: 'rls violation' },
    });
    await expect(controller.exportStudents('csv', req(), res)).rejects.toThrow(
      InternalServerErrorException,
    );
    // The raw supabase message must never reach the client response.
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).not.toHaveBeenCalled();
  });

  it('logs the full supabase error server-side on failure', async () => {
    chain.is.mockResolvedValue({
      data: null,
      error: { message: 'rls violation' },
    });
    const logSpy = jest
      .spyOn((controller as any).logger, 'error')
      .mockImplementation(() => undefined);
    await expect(
      controller.exportStudents('csv', req(), res),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining('rls violation'),
    );
  });

  it('selects an explicit student column allowlist (no SELECT *)', async () => {
    chain.is.mockResolvedValue({ data: [], error: null });
    await controller.exportStudents('csv', req(), res);
    const selectArg = chain.select.mock.calls[0][0] as string;
    expect(selectArg).not.toContain('*');
    expect(selectArg).toContain('admission_number');
    expect(selectArg).toContain('first_name');
    expect(selectArg).toContain('last_name');
    expect(selectArg).toContain('current_status');
  });

  it('falls back to empty tenant_id when missing', async () => {
    chain.is.mockResolvedValue({ data: [], error: null });
    await controller.exportStudents('csv', { user: { sub: 'u1' } } as any, res);
    expect(chain.eq).toHaveBeenCalledWith('tenant_id', '');
  });

  it('asString helper coerces numbers and booleans, falls back for non-primitives', async () => {
    chain.is.mockResolvedValue({
      data: [
        {
          // first_name is a number — asString must coerce to '7'
          first_name: 7,
          last_name: false,
          admission_number: 'ADM-A',
          profiles: { full_name: 'Doe John' },
          student_enrollments: [],
        },
        {
          // first_name is an object — asString returns fallback ''
          first_name: { not: 'a string' },
          last_name: '',
          admission_number: 'ADM-B',
          profiles: { full_name: 'Smith Jane' },
          student_enrollments: [],
        },
      ],
      error: null,
    });
    await controller.exportStudents('csv', req(), res);
    const flat = exportService.exportStudents.mock.calls[0][0];
    expect(flat[0].first_name).toBe('7');
    expect(flat[0].last_name).toBe('false');
    // For row 2 (object first_name), asString returns '' so falls back to
    // profiles.full_name.split(' ')[0]
    expect(flat[1].first_name).toBe('Smith');
  });

  it('derives first/last name from profiles.full_name when student lacks them', async () => {
    chain.is.mockResolvedValue({
      data: [
        {
          admission_number: 'ADM002',
          first_name: '',
          last_name: '',
          profiles: { full_name: 'Grace Hopper' },
          student_enrollments: [
            {
              status: 'enrolled',
              grade_levels: { name: 'Grade 2' },
              enrollment_date: '2026-02-01',
            },
          ],
        },
      ],
      error: null,
    });
    await controller.exportStudents('csv', req(), res);
    const flat = exportService.exportStudents.mock.calls[0][0][0];
    expect(flat.first_name).toBe('Grace');
    expect(flat.last_name).toBe('Hopper');
  });

  it('skips enrollment when none has status=enrolled', async () => {
    chain.is.mockResolvedValue({
      data: [
        {
          admission_number: 'ADM003',
          first_name: 'X',
          last_name: 'Y',
          student_enrollments: [
            { status: 'withdrawn', grade_levels: { name: 'G3' } },
          ],
        },
      ],
      error: null,
    });
    await controller.exportStudents('csv', req(), res);
    const flat = exportService.exportStudents.mock.calls[0][0][0];
    expect(flat.grade_level).toBe('N/A');
    expect(flat.enrollment_date).toBeNull();
  });

  it('handles missing student_enrollments', async () => {
    chain.is.mockResolvedValue({
      data: [
        {
          admission_number: 'ADM004',
          first_name: 'X',
          last_name: 'Y',
        },
      ],
      error: null,
    });
    await controller.exportStudents('csv', req(), res);
    expect(exportService.exportStudents).toHaveBeenCalled();
  });

  it('handles null data gracefully', async () => {
    chain.is.mockResolvedValue({ data: null, error: null });
    await controller.exportStudents('csv', req(), res);
    expect(exportService.exportStudents).toHaveBeenCalledWith([], 'csv');
  });
});
