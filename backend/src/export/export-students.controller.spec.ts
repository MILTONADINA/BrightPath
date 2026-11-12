import { authenticatedRequestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ExportStudentsController } from './export-students.controller';
import { DataExportService } from './export.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  EXPORT_PAGE_SIZE,
  fetchAllPages,
} from './export-students-paging.helper';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import {
  FeatureEntitlementGuard,
  REQUIRED_ENTITLEMENT_KEY,
} from '../entitlements/feature-entitlement.guard';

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
    ({
      user: { sub: 'u1', tenant_id: tenantId },
      organizationScope: { tenantWide: true, organizationIds: [] },
    }) as any;

  it('is backend-gated by the bulk_operations entitlement', () => {
    const guards =
      (Reflect.getMetadata(GUARDS_METADATA, ExportStudentsController) as
        Array<{ name?: string }> | undefined) ?? [];
    expect(guards.map((guard) => guard.name)).toContain(
      'FeatureEntitlementGuard',
    );
    expect(
      Reflect.getMetadata(REQUIRED_ENTITLEMENT_KEY, ExportStudentsController),
    ).toBe('bulk_operations');
  });

  beforeEach(async () => {
    chain = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      in: jest.fn().mockReturnThis(),
      is: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      // The read is paged (PostgREST max_rows) — .range() is the terminal call.
      range: jest.fn(),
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
      .overrideGuard(FeatureEntitlementGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ExportStudentsController);
  });

  it('exports students and writes correct response headers', async () => {
    chain.range.mockResolvedValue({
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
      expect.stringMatching(/^attachment; filename="students-\d+\.csv"; filename\*=UTF-8''students-\d+\.csv$/),
    );
    expect(res.send).toHaveBeenCalled();
  });

  it('skips a soft-deleted enrollment (does not export its stale grade level)', async () => {
    // DELETE /enrollments/:id sets deleted_at but leaves status 'enrolled', so a
    // tombstoned row still matches ENROLLED_STATUSES — the export must ignore it
    // and use the live enrollment's grade level, not the deleted one's.
    chain.range.mockResolvedValue({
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
    chain.range.mockResolvedValue({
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
    chain.range.mockResolvedValue({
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
    chain.range.mockResolvedValue({ data: [], error: null });
    await controller.exportStudents('csv', req(), res);
    const selectArg = chain.select.mock.calls[0][0] as string;
    expect(selectArg).not.toContain('*');
    expect(selectArg).toContain('admission_number');
    expect(selectArg).toContain('first_name');
    expect(selectArg).toContain('last_name');
    expect(selectArg).toContain('current_status');
  });

  it('refuses with a 403 when the tenant is missing and does not query', async () => {
    chain.range.mockResolvedValue({ data: [], error: null });
    await expect(
      controller.exportStudents(
        'csv',
        authenticatedRequestFixture({ user: { sub: 'u1' } }),
        res,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(chain.eq).not.toHaveBeenCalled();
  });

  it('asString helper coerces numbers and booleans, falls back for non-primitives', async () => {
    chain.range.mockResolvedValue({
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
    chain.range.mockResolvedValue({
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
    chain.range.mockResolvedValue({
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
    chain.range.mockResolvedValue({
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
    chain.range.mockResolvedValue({ data: null, error: null });
    await controller.exportStudents('csv', req(), res);
    expect(exportService.exportStudents).toHaveBeenCalledWith([], 'csv');
  });

  // Regression: an unbounded select is capped at PostgREST max_rows (1000) and
  // returns error === null, so a 1,400-student register used to download as an
  // official-looking file missing 400 students.
  it('pages past max_rows instead of silently truncating the register', async () => {
    const row = (n: number) => ({
      admission_number: `ADM${n}`,
      first_name: 'A',
      last_name: 'B',
      student_enrollments: [],
    });
    const firstPage = Array.from({ length: EXPORT_PAGE_SIZE }, (_, i) =>
      row(i),
    );
    const secondPage = Array.from({ length: 400 }, (_, i) =>
      row(EXPORT_PAGE_SIZE + i),
    );
    chain.range
      .mockResolvedValueOnce({ data: firstPage, error: null })
      .mockResolvedValueOnce({ data: secondPage, error: null });

    await controller.exportStudents('csv', req(), res);

    expect(chain.order).toHaveBeenCalledWith('id', { ascending: true });
    expect(chain.range).toHaveBeenNthCalledWith(1, 0, EXPORT_PAGE_SIZE - 1);
    expect(chain.range).toHaveBeenNthCalledWith(
      2,
      EXPORT_PAGE_SIZE,
      EXPORT_PAGE_SIZE * 2 - 1,
    );
    const flat = exportService.exportStudents.mock.calls[0][0];
    expect(flat).toHaveLength(EXPORT_PAGE_SIZE + 400);
    expect(flat[EXPORT_PAGE_SIZE + 399].admission_number).toBe('ADM1399');
  });

  it('surfaces an error raised on a later page as a scrubbed 500', async () => {
    chain.range
      .mockResolvedValueOnce({
        data: Array.from({ length: EXPORT_PAGE_SIZE }, () => ({
          admission_number: 'ADM',
          student_enrollments: [],
        })),
        error: null,
      })
      .mockResolvedValueOnce({ data: null, error: { message: 'timeout' } });

    await expect(controller.exportStudents('csv', req(), res)).rejects.toThrow(
      InternalServerErrorException,
    );
    expect(exportService.exportStudents).not.toHaveBeenCalled();
  });

  it('fetchAllPages fails loudly at the row ceiling rather than truncating', async () => {
    const runPage = jest
      .fn()
      .mockResolvedValue({ data: [{ id: 1 }, { id: 2 }], error: null });
    const result = await fetchAllPages<{ id: number }>(runPage, 2, 4);
    expect(runPage).toHaveBeenCalledTimes(2);
    expect(result.data).toBeNull();
    expect(result.error?.message).toContain('4-row ceiling');
  });

  it('FR-001: a school-scoped caller gets the leaf predicate in the query before paging', async () => {
    chain.range.mockResolvedValue({ data: [], error: null });
    const scoped = {
      user: { sub: 'u1', tenant_id: 'tenant-1' },
      organizationScope: { tenantWide: false, organizationIds: ['org-a'] },
    } as any;
    await controller.exportStudents('csv', scoped, res);
    expect(chain.eq).toHaveBeenCalledWith('tenant_id', 'tenant-1');
    expect(chain.in).toHaveBeenCalledWith('organization_id', ['org-a']);
    expect(chain.in.mock.invocationCallOrder[0]).toBeLessThan(
      chain.range.mock.invocationCallOrder[0],
    );
  });

  it('FR-001: a caller scoped to no school, or with no scope, reads nothing', async () => {
    const none = {
      user: { sub: 'u1', tenant_id: 'tenant-1' },
      organizationScope: { tenantWide: false, organizationIds: [] },
    } as any;
    await expect(controller.exportStudents('csv', none, res)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(
      controller.exportStudents(
        'csv',
        { user: { sub: 'u1', tenant_id: 'tenant-1' } } as any,
        res,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(chain.range).not.toHaveBeenCalled();
  });

  it('FR-001: a tenant-wide caller adds no leaf filter', async () => {
    chain.range.mockResolvedValue({ data: [], error: null });
    await controller.exportStudents('csv', req(), res);
    expect(chain.in).not.toHaveBeenCalled();
  });
});
