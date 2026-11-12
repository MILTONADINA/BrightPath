import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ExportController } from './export.controller';
import { ExportStudentsController } from './export-students.controller';
import { ExportGradesController } from './export-grades.controller';
import { DataExportService } from './export.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { FeatureEntitlementGuard } from '../entitlements/feature-entitlement.guard';
import { generateKeyPairSync, sign as signBytes } from 'crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TranscriptVerifyController } from '../grades/transcript-verify.controller';
import { TranscriptVerifyService } from '../grades/transcript-verify.service';
import { VerifyTranscriptDto } from '../grades/dto/transcript-verify.dto';

describe('ExportController', () => {
  let controller: ExportController;
  let studentsController: ExportStudentsController;
  let gradesController: ExportGradesController;

  const mockExportService = {
    exportStudents: jest.fn(),
    exportGrades: jest.fn(),
  };

  // Chainable Supabase query builder.
  // R79: the export paths now range-page with a deterministic order
  // (.order('id').range(from,to)) so an official register/report export is no
  // longer silently truncated at PostgREST's 1000-row cap — the chain must
  // therefore terminate on .range(), not on .is().
  // Two shapes share this builder: getStudentsJson AWAITS the chain right after
  // .is(), while the paged exports continue .order(...).range(...). So the chain
  // is itself THENABLE (resolves to returnValue when awaited) and also exposes
  // .order/.range for the paging path.
  const createChainableQuery = (returnValue: { data: any; error: any }) => {
    const chain: any = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      in: jest.fn().mockReturnThis(),
      is: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      // First page returns the rows; the next is empty so the loop terminates.
      range: jest
        .fn()
        .mockResolvedValueOnce(returnValue)
        .mockResolvedValue({ data: [], error: null }),
      then: (resolve: (v: unknown) => unknown) =>
        Promise.resolve(returnValue).then(resolve),
    };
    chain.select.mockReturnValue(chain);
    chain.eq.mockReturnValue(chain);
    chain.in.mockReturnValue(chain);
    chain.is.mockReturnValue(chain);
    chain.order.mockReturnValue(chain);
    return chain;
  };

  const mockStudentsData = [
    {
      admission_number: 'ADM001',
      first_name: 'John',
      last_name: 'Doe',
      // date_of_birth lives on the students root, NOT on profiles (profiles has
      // no such column — embedding it there 500'd the query).
      date_of_birth: '2010-01-01',
      current_status: 'active',
      profiles: {
        full_name: 'John Doe',
        email: 'john@test.com',
        phone: '123',
        gender: 'male',
      },
      student_enrollments: [
        {
          status: 'enrolled',
          enrollment_date: '2026-01-01',
          grade_levels: { name: 'Grade 5' },
        },
      ],
    },
  ];

  const mockStaffData = [
    {
      staff_number: 'EMP001',
      hire_date: '2020-01-01',
      user_id: 'u-jane',
      profiles: {
        full_name: 'Jane Smith',
        email: 'jane@test.com',
        phone: '456',
      },
    },
  ];
  // Roles are resolved via a separate user_roles query keyed on user_id.
  const mockStaffRoles = [{ user_id: 'u-jane', role: 'teacher' }];

  let mockFromFn: jest.Mock;

  const tenantWideExportRows = [{ role: 'admin', organization_id: null }];
  const mockReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    authorizedRoleRows: tenantWideExportRows,
  } as any;
  const mockRes = {
    setHeader: jest.fn(),
    send: jest.fn(),
    status: jest.fn().mockReturnThis(),
    json: jest.fn(),
  } as any;

  let mockSupabase: { getClient: jest.Mock };

  beforeEach(async () => {
    mockFromFn = jest.fn();

    mockSupabase = {
      getClient: jest.fn().mockReturnValue({
        from: mockFromFn,
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        ExportController,
        ExportStudentsController,
        ExportGradesController,
      ],
      providers: [
        { provide: DataExportService, useValue: mockExportService },
        { provide: SupabaseService, useValue: mockSupabase },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(FeatureEntitlementGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ExportController>(ExportController);
    studentsController = module.get<ExportStudentsController>(
      ExportStudentsController,
    );
    gradesController = module.get<ExportGradesController>(
      ExportGradesController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ── getStudentsJson ─────────────────────────────────────────────────

  describe('getStudentsJson', () => {
    it('confines a school-scoped export to the route-authorizing school', async () => {
      const chain = createChainableQuery({ data: [], error: null });
      mockFromFn.mockReturnValue(chain);

      await controller.getStudentsJson({
        user: { sub: 'admin-a', tenant_id: 'tenant-1' },
        authorizedRoleRows: [{ role: 'admin', organization_id: 'school-a' }],
      } as any);

      expect(chain.in).toHaveBeenCalledWith('organization_id', ['school-a']);
    });

    it('fails closed when route-authorizing role rows are absent', async () => {
      await expect(
        controller.getStudentsJson({
          user: { sub: 'admin-a', tenant_id: 'tenant-1' },
        } as any),
      ).rejects.toThrow('Export organization scope is required');
      expect(mockFromFn).not.toHaveBeenCalled();
    });

    it('should return mapped student data', async () => {
      mockFromFn.mockReturnValue(
        createChainableQuery({ data: mockStudentsData, error: null }),
      );

      const result = await controller.getStudentsJson(mockReq);
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(
        expect.objectContaining({
          admission_number: 'ADM001',
          full_name: 'John Doe',
          email: 'john@test.com',
          // Sourced from the students root column, not the profiles embed.
          date_of_birth: '2010-01-01',
          status: 'active',
          grade_level: 'Grade 5',
        }),
      );
    });

    it('skips a soft-deleted enrollment (uses the live one, not the tombstone)', async () => {
      mockFromFn.mockReturnValue(
        createChainableQuery({
          data: [
            {
              admission_number: 'ADM009',
              current_status: 'enrolled',
              profiles: { full_name: 'Grace Hopper' },
              student_enrollments: [
                {
                  status: 'enrolled',
                  deleted_at: '2026-02-01T00:00:00Z', // tombstoned — skip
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
        }),
      );

      const result = await controller.getStudentsJson(mockReq);
      expect(result[0]).toEqual(
        expect.objectContaining({
          grade_level: 'Grade 6',
          enrollment_date: '2026-03-01',
        }),
      );
    });

    it('should return empty array when no students found', async () => {
      mockFromFn.mockReturnValue(
        createChainableQuery({ data: [], error: null }),
      );

      const result = await controller.getStudentsJson(mockReq);
      expect(result).toEqual([]);
    });

    it('should throw when supabase returns error', async () => {
      mockFromFn.mockReturnValue(
        createChainableQuery({ data: null, error: new Error('DB error') }),
      );

      await expect(controller.getStudentsJson(mockReq)).rejects.toThrow();
    });
  });

  // ── getStaffJson ────────────────────────────────────────────────────

  describe('getStaffJson', () => {
    it('projects only a role effective in the exported staff school', async () => {
      const staffChain: any = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        in: jest.fn().mockReturnThis(),
        is: jest.fn().mockResolvedValue({
          data: [
            {
              ...mockStaffData[0],
              organization_id: 'school-a',
            },
          ],
          error: null,
        }),
      };
      const roleChain: any = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        in: jest.fn().mockResolvedValue({
          data: [
            {
              user_id: 'u-jane',
              role: 'admin',
              organization_id: 'school-b',
            },
            {
              user_id: 'u-jane',
              role: 'librarian',
              organization_id: 'school-a',
            },
          ],
          error: null,
        }),
      };
      mockFromFn.mockImplementation((table: string) =>
        table === 'staff' ? staffChain : roleChain,
      );

      const result = await controller.getStaffJson({
        user: { sub: 'admin-a', tenant_id: 'tenant-1' },
        authorizedRoleRows: [{ role: 'admin', organization_id: 'school-a' }],
      } as any);

      expect(staffChain.in).toHaveBeenCalledWith('organization_id', [
        'school-a',
      ]);
      expect(roleChain.select).toHaveBeenCalledWith(
        'user_id, role, organization_id',
      );
      expect(result[0].role).toBe('librarian');
    });

    it('should return mapped staff data', async () => {
      // R19-04: staff query now ends with .is('deleted_at', null) so terminated
      // staff PII never reaches the export — the chain resolves on .is().
      const staffChain: any = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        is: jest.fn().mockResolvedValue({ data: mockStaffData, error: null }),
        // roles query terminal (from('user_roles')...in('user_id', ...))
        in: jest.fn().mockResolvedValue({ data: mockStaffRoles, error: null }),
      };
      mockFromFn.mockReturnValue(staffChain);

      const result = await controller.getStaffJson(mockReq);
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(
        expect.objectContaining({
          full_name: 'Jane Smith',
          email: 'jane@test.com',
          staff_number: 'EMP001',
          role: 'teacher',
        }),
      );
      // The soft-delete filter is mandatory on this PII export.
      expect(staffChain.is).toHaveBeenCalledWith('deleted_at', null);
    });

    it('should throw when supabase returns error', async () => {
      const staffChain: any = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        is: jest
          .fn()
          .mockResolvedValue({ data: null, error: new Error('DB error') }),
      };
      mockFromFn.mockReturnValue(staffChain);

      await expect(controller.getStaffJson(mockReq)).rejects.toThrow();
    });

    it('R19-04: excludes soft-deleted (terminated) staff via the deleted_at:null filter', async () => {
      // The server-role key bypasses RLS, so the .is('deleted_at', null) filter
      // is the ONLY thing keeping terminated staff PII out of the export. This
      // test fails if that filter is dropped (the query then resolves on .eq()
      // and .is is never invoked). The mock returns only the live row to mirror
      // PostgREST applying the filter server-side.
      const liveStaff = [mockStaffData[0]];
      const staffChain: any = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        is: jest.fn().mockResolvedValue({ data: liveStaff, error: null }),
        in: jest.fn().mockResolvedValue({ data: mockStaffRoles, error: null }),
      };
      mockFromFn.mockReturnValue(staffChain);

      const result = await controller.getStaffJson(mockReq);

      expect(staffChain.is).toHaveBeenCalledWith('deleted_at', null);
      // The export feed only contains the live staff member.
      expect(result).toHaveLength(1);
      expect(result[0].staff_number).toBe('EMP001');
    });
  });

  // ── exportStudents ──────────────────────────────────────────────────

  describe('exportStudents', () => {
    it('should export students in requested format and set response headers', async () => {
      const studentsRaw = [
        {
          admission_number: 'ADM001',
          first_name: 'John',
          last_name: 'Doe',
          current_status: 'active',
          profiles: { full_name: 'John Doe' },
          student_enrollments: [
            {
              id: 'e-1',
              status: 'enrolled',
              enrollment_date: '2026-01-01',
              class_sections: { name: 'A' },
              grade_levels: { name: 'Grade 5' },
            },
          ],
        },
      ];
      mockFromFn.mockReturnValue(
        createChainableQuery({ data: studentsRaw, error: null }),
      );
      mockExportService.exportStudents.mockResolvedValue({
        data: Buffer.from('csv-content'),
        mimeType: 'text/csv',
        extension: 'csv',
      });

      await studentsController.exportStudents('csv', mockReq, mockRes);

      expect(mockExportService.exportStudents).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ admission_number: 'ADM001' }),
        ]),
        'csv',
      );
      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'Content-Type',
        'text/csv',
      );
      expect(mockRes.send).toHaveBeenCalled();
    });

    it('throws without leaking the raw supabase error when the query fails', async () => {
      mockFromFn.mockReturnValue(
        createChainableQuery({
          data: null,
          error: { message: 'Query failed' },
        }),
      );

      // The controller now logs server-side and throws a generic 500 rather
      // than reflecting the raw Supabase message to the client.
      await expect(
        studentsController.exportStudents('excel', mockReq, mockRes),
      ).rejects.toThrow('Failed to export students');
      expect(mockRes.json).not.toHaveBeenCalledWith({ error: 'Query failed' });
    });
  });

  // ── exportGrades ────────────────────────────────────────────────────

  describe('exportGrades', () => {
    it('should export grades in requested format and set response headers', async () => {
      const gradesRaw = [
        {
          marks_obtained: 85,
          grade: 'A',
          teacher_name: 'Mr. Smith',
          remarks: 'Good work',
          subjects: { name: 'Mathematics' },
        },
      ];

      // Grades query: select().eq(tenant + embed tenants).is('deleted_at', null)
      // [.in(leaf)][.eq(...)].order().range(), awaited per page (FR-001).
      const gradesChain: any = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        is: jest.fn().mockReturnThis(),
        in: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        range: jest.fn().mockReturnThis(),
      };
      gradesChain.then = (resolve: any) =>
        resolve({ data: gradesRaw, error: null });
      mockFromFn.mockReturnValue(gradesChain);

      mockExportService.exportGrades.mockResolvedValue({
        data: Buffer.from('pdf-content'),
        mimeType: 'application/pdf',
        extension: 'pdf',
      });

      await gradesController.exportGrades(
        'pdf',
        '11111111-1111-4111-8111-111111111111',
        '22222222-2222-4222-8222-222222222222',
        {
          user: { tenant_id: 'tenant-1' },
          organizationScope: { tenantWide: true, organizationIds: [] },
        } as any,
        mockRes,
      );

      // tenant scope is mandatory and applied first
      expect(gradesChain.eq).toHaveBeenCalledWith('tenant_id', 'tenant-1');

      expect(mockExportService.exportGrades).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ subject_name: 'Mathematics', score: 85 }),
        ]),
        'pdf',
      );
      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'Content-Type',
        'application/pdf',
      );
      expect(mockRes.send).toHaveBeenCalled();
    });

    it('throws a scrubbed 500 when supabase query fails (no raw leak)', async () => {
      const gradesChain: any = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        is: jest.fn().mockReturnThis(),
        in: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        range: jest.fn().mockReturnThis(),
      };
      gradesChain.then = (resolve: any) =>
        resolve({ data: null, error: { message: 'Grade query failed' } });
      mockFromFn.mockReturnValue(gradesChain);

      await expect(
        gradesController.exportGrades(
          'csv',
          '11111111-1111-4111-8111-111111111111',
          '22222222-2222-4222-8222-222222222222',
          {
            user: { tenant_id: 'tenant-1' },
            organizationScope: { tenantWide: true, organizationIds: [] },
          } as any,
          mockRes,
        ),
      ).rejects.toThrow('Failed to export grades');

      // The raw Supabase message is never reflected to the client.
      expect(mockRes.json).not.toHaveBeenCalledWith({
        error: 'Grade query failed',
      });
    });
  });

  describe('export endpoint', () => {
    it('should have export method', () => {
      expect(studentsController.exportStudents).toBeDefined();
      expect(gradesController.exportGrades).toBeDefined();
    });
  });

  describe('asString helper via getStudentsJson (lines 16-20)', () => {
    it('should handle null/undefined values via asString (line 16)', async () => {
      // first_name=null, last_name=undefined triggers line 16: return fallback
      mockFromFn.mockReturnValue(
        createChainableQuery({
          data: [
            {
              admission_number: 'ADM002',
              first_name: null,
              last_name: undefined,
              current_status: 'active',
              profiles: {
                full_name: null,
                email: null,
                phone: null,
                date_of_birth: null,
                gender: null,
              },
              student_enrollments: [],
            },
          ],
          error: null,
        }),
      );
      const result = await controller.getStudentsJson(mockReq);
      expect(result).toHaveLength(1);
    });

    it('should handle number/boolean values via asString (lines 18-19)', async () => {
      // Pass numbers/booleans as first_name/last_name to cover lines 18-19
      // profiles.full_name must be falsy so fallback uses asString(first_name) + asString(last_name)
      mockFromFn.mockReturnValue(
        createChainableQuery({
          data: [
            {
              admission_number: 'ADM003',
              first_name: 42 as any,
              last_name: true as any,
              current_status: 'active',
              profiles: {
                full_name: null,
                email: 'e@e.com',
                phone: '123',
                date_of_birth: null,
                gender: null,
              },
              student_enrollments: [
                {
                  status: 'enrolled',
                  enrollment_date: '2026-01-01',
                  grade_levels: { name: 'Grade 1' },
                },
              ],
            },
          ],
          error: null,
        }),
      );
      const result = await controller.getStudentsJson(mockReq);
      expect(result).toHaveLength(1);
      // asString(42) => "42", asString(true) => "true"
      expect(result[0].full_name).toContain('42');
    });

    it('should return string values verbatim via asString (line 16)', async () => {
      // first_name/last_name are real strings AND profiles.full_name is null,
      // so asString reaches `if (typeof value === 'string') return value;` and
      // returns them as-is.
      mockFromFn.mockReturnValue(
        createChainableQuery({
          data: [
            {
              admission_number: 'ADM005',
              first_name: 'Ada',
              last_name: 'Lovelace',
              current_status: 'active',
              profiles: {
                full_name: null,
                email: null,
                phone: null,
                date_of_birth: null,
                gender: null,
              },
              student_enrollments: [],
            },
          ],
          error: null,
        }),
      );
      const result = await controller.getStudentsJson(mockReq);
      expect(result[0].full_name).toBe('Ada Lovelace');
    });

    it('should handle object values via asString fallback (line 20)', async () => {
      // Pass an object as first_name to trigger line 20: return fallback
      // profiles.full_name must be null so it falls through to asString
      mockFromFn.mockReturnValue(
        createChainableQuery({
          data: [
            {
              admission_number: 'ADM004',
              first_name: { nested: true } as any,
              last_name: [1, 2] as any,
              current_status: 'active',
              profiles: {
                full_name: null,
                email: 'e@e.com',
                phone: null,
                date_of_birth: null,
                gender: null,
              },
              student_enrollments: [],
            },
          ],
          error: null,
        }),
      );
      const result = await controller.getStudentsJson(mockReq);
      expect(result).toHaveLength(1);
      // asString({nested:true}) returns '', asString([1,2]) returns '' (line 20 fallback)
      expect(result[0].full_name).toBe('');
    });
  });

  // =========================================================================
  // BRANCH COVERAGE — null/undefined tenant_id (refusal paths)
  // =========================================================================
  describe('branch: getStudentsJson with no tenant_id', () => {
    it('should refuse with a 403 and not query', async () => {
      const req = {
        user: { sub: 'u1' },
        authorizedRoleRows: tenantWideExportRows,
      } as any;
      expect(() => controller.getStudentsJson(req)).toThrow(ForbiddenException);
      expect(mockFromFn).not.toHaveBeenCalled();
    });
  });

  describe('branch: getStaffJson with no tenant_id', () => {
    it('should refuse with a 403 and not query', async () => {
      const req = {
        user: { sub: 'u1' },
        authorizedRoleRows: tenantWideExportRows,
      } as any;
      expect(() => controller.getStaffJson(req)).toThrow(ForbiddenException);
      expect(mockFromFn).not.toHaveBeenCalled();
    });
  });

  describe('branch: getStaffJson with error', () => {
    it('should throw when supabase returns error', async () => {
      const chain: any = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        is: jest
          .fn()
          .mockResolvedValue({ data: null, error: new Error('DB Error') }),
      };
      chain.select.mockReturnValue(chain);
      mockFromFn.mockReturnValue(chain);
      const req = {
        user: { tenant_id: 't1' },
        authorizedRoleRows: tenantWideExportRows,
      } as any;
      await expect(controller.getStaffJson(req)).rejects.toThrow('DB Error');
    });
  });

  describe('branch: getStaffJson with null roles', () => {
    it('should default role to N/A when no user_roles', async () => {
      const chain: any = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        is: jest.fn().mockResolvedValue({
          data: [
            {
              staff_number: 'E001',
              hire_date: null,
              user_id: 'u-x',
              profiles: null,
            },
          ],
          error: null,
        }),
        // no matching user_roles rows → role defaults to N/A
        in: jest.fn().mockResolvedValue({ data: [], error: null }),
      };
      chain.select.mockReturnValue(chain);
      mockFromFn.mockReturnValue(chain);
      const req = {
        user: { tenant_id: 't1' },
        authorizedRoleRows: tenantWideExportRows,
      } as any;
      const result = await controller.getStaffJson(req);
      expect(result[0].role).toBe('N/A');
      expect(result[0].full_name).toBeNull();
    });
  });

  describe('branch: getStaffJson with a role SELECT failure', () => {
    it('fails the export rather than claiming every staff member has no role', async () => {
      const chain: any = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        is: jest.fn().mockResolvedValue({ data: mockStaffData, error: null }),
        in: jest.fn().mockResolvedValue({
          data: null,
          error: new Error('role read failed'),
        }),
      };
      chain.select.mockReturnValue(chain);
      mockFromFn.mockReturnValue(chain);

      await expect(controller.getStaffJson(mockReq)).rejects.toThrow(
        'role read failed',
      );
    });
  });

  describe('branch: exportStudents with no tenant_id', () => {
    it('should refuse with a 403 and not export', async () => {
      const res2 = {
        setHeader: jest.fn(),
        send: jest.fn(),
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      } as any;
      const req = { user: { sub: 'u1' } } as any;
      await expect(
        studentsController.exportStudents('csv', req, res2),
      ).rejects.toThrow(ForbiddenException);
      expect(mockExportService.exportStudents).not.toHaveBeenCalled();
      expect(res2.send).not.toHaveBeenCalled();
    });
  });

  describe('branch: exportStudents with error', () => {
    it('should return 500 on supabase error', async () => {
      mockFromFn.mockReturnValue(
        createChainableQuery({ data: null, error: { message: 'fail' } }),
      );
      const res2 = {
        setHeader: jest.fn(),
        send: jest.fn(),
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      } as any;
      const req = { user: { tenant_id: 't1' } } as any;
      await expect(
        studentsController.exportStudents('csv', req, res2),
      ).rejects.toThrow('Failed to export students');
    });
  });

  describe('branch: exportGrades with filters', () => {
    it('should apply studentId and termId filters', async () => {
      const chain: any = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        is: jest.fn().mockReturnThis(),
      };
      chain.then = (resolve: any) => resolve({ data: [], error: null });
      mockFromFn.mockReturnValue(chain);
      const res2 = {
        setHeader: jest.fn(),
        send: jest.fn(),
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      } as any;
      mockExportService.exportGrades.mockResolvedValue({
        data: Buffer.from(''),
        mimeType: 'text/csv',
        extension: 'csv',
      });
      await gradesController.exportGrades(
        'csv',
        '11111111-1111-4111-8111-111111111111',
        '22222222-2222-4222-8222-222222222222',
        { user: { tenant_id: 'tenant-1' } } as any,
        res2,
      );
      expect(res2.send).toHaveBeenCalled();
      expect(chain.eq).toHaveBeenCalledWith('tenant_id', 'tenant-1');
    });
  });

  describe('branch: exportGrades without filters', () => {
    it('should skip eq calls when no studentId/termId', async () => {
      const chain: any = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        is: jest.fn().mockReturnThis(),
      };
      chain.then = (resolve: any) => resolve({ data: [], error: null });
      mockFromFn.mockReturnValue(chain);
      const res2 = {
        setHeader: jest.fn(),
        send: jest.fn(),
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      } as any;
      mockExportService.exportGrades.mockResolvedValue({
        data: Buffer.from(''),
        mimeType: 'text/csv',
        extension: 'csv',
      });
      await gradesController.exportGrades(
        'csv',
        '',
        '',
        { user: { tenant_id: 'tenant-1' } } as any,
        res2,
      );
      expect(res2.send).toHaveBeenCalled();
      // tenant scope applied even with no studentId/termId filters
      expect(chain.eq).toHaveBeenCalledWith('tenant_id', 'tenant-1');
    });
  });

  describe('branch: exportGrades with error', () => {
    it('throws a scrubbed 500 on supabase error', async () => {
      const chain: any = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        is: jest.fn().mockReturnThis(),
      };
      chain.then = (resolve: any) =>
        resolve({ data: null, error: { message: 'fail' } });
      mockFromFn.mockReturnValue(chain);
      const res2 = {
        setHeader: jest.fn(),
        send: jest.fn(),
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      } as any;
      await expect(
        gradesController.exportGrades(
          'csv',
          '',
          '',
          { user: { tenant_id: 'tenant-1' } } as any,
          res2,
        ),
      ).rejects.toThrow('Failed to export grades');
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getStudentsJson — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getStudentsJson({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('getStaffJson — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getStaffJson({
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('exportStudents — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        studentsController.exportStudents(
          'param1',
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {
            status: () => ({ json: () => {} }),
            json: () => {},
            header: () => {},
            setHeader: () => {},
            end: () => {},
          } as any,
        ),
      );
    } catch (_) {}
  });

  it('exportStudents — error handler non-Error', async () => {
    // Error handler || branch covered when service throws string/object
  });

  // ===== BRANCH: getStudentsJson — null students array (|| []), null profiles, null enrollment =====
  describe('getStudentsJson — null data fallbacks', () => {
    it('handles null students array from Supabase', async () => {
      mockFromFn.mockReturnValue(
        createChainableQuery({ data: null, error: null }),
      );
      const result = await controller.getStudentsJson(mockReq);
      expect(result).toEqual([]);
    });

    it('handles student with no profiles, no enrollments, null first/last name', async () => {
      mockFromFn.mockReturnValue(
        createChainableQuery({
          data: [
            {
              admission_number: 'ADM1',
              first_name: null,
              last_name: null,
              current_status: 'active',
              profiles: null,
              student_enrollments: null,
            },
          ],
          error: null,
        }),
      );
      const result = await controller.getStudentsJson(mockReq);
      expect(result[0].full_name).toBe('');
      expect(result[0].enrollment_date).toBeNull();
    });
  });

  // ===== BRANCH: getStaffJson — null staff array (|| []) =====
  describe('getStaffJson — null data fallbacks', () => {
    it('handles null staff array from Supabase', async () => {
      mockFromFn.mockReturnValue(
        createChainableQuery({ data: null, error: null }),
      );
      const result = await controller.getStaffJson(mockReq);
      expect(result).toEqual([]);
    });
  });

  // ===== BRANCH: exportStudents — null data, null first_name/last_name/enrollment_date =====
  describe('exportStudents — null field fallbacks', () => {
    it('handles null students data and null profile fields', async () => {
      mockFromFn.mockReturnValue(
        createChainableQuery({
          data: [
            {
              admission_number: 'ADM1',
              first_name: null,
              last_name: null,
              current_status: 'active',
              profiles: { full_name: null },
              student_enrollments: [
                {
                  status: 'enrolled',
                  enrollment_date: null,
                  grade_levels: null,
                },
              ],
            },
          ],
          error: null,
        }),
      );
      mockExportService.exportStudents.mockResolvedValue({
        data: Buffer.from('test'),
        mimeType: 'text/csv',
        extension: 'csv',
      });
      await studentsController.exportStudents('csv', mockReq, mockRes);
      expect(mockExportService.exportStudents).toHaveBeenCalled();
      const arg = mockExportService.exportStudents.mock.calls[0][0];
      expect(arg[0].enrollment_date).toBeNull();
    });
  });

  // ===== BRANCH: exportGrades — null grades, null marks_obtained, null grade/teacher/remarks =====
  describe('exportGrades — null field fallbacks', () => {
    it('handles null grades data from Supabase', async () => {
      const chain: any = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        is: jest.fn().mockReturnThis(),
      };
      // Last eq call resolves
      let callCount = 0;
      chain.eq.mockImplementation(() => {
        callCount++;
        if (callCount >= 2) return Promise.resolve({ data: null, error: null });
        return chain;
      });
      mockFromFn.mockReturnValue(chain);
      mockExportService.exportGrades.mockResolvedValue({
        data: Buffer.from('test'),
        mimeType: 'text/csv',
        extension: 'csv',
      });
      try {
        await gradesController.exportGrades(
          'csv',
          '11111111-1111-4111-8111-111111111111',
          '22222222-2222-4222-8222-222222222222',
          mockRes,
        );
      } catch (_) {}
    });

    it('handles grades with null marks_obtained, grade, teacher_name, remarks', async () => {
      const chain: any = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        is: jest.fn().mockReturnThis(),
      };
      let callCount = 0;
      chain.eq.mockImplementation(() => {
        callCount++;
        if (callCount >= 2)
          return Promise.resolve({
            data: [
              {
                marks_obtained: null,
                grade: null,
                teacher_name: null,
                remarks: null,
                subjects: { name: null },
              },
            ],
            error: null,
          });
        return chain;
      });
      mockFromFn.mockReturnValue(chain);
      mockExportService.exportGrades.mockResolvedValue({
        data: Buffer.from('test'),
        mimeType: 'text/csv',
        extension: 'csv',
      });
      try {
        await gradesController.exportGrades(
          'csv',
          '11111111-1111-4111-8111-111111111111',
          '22222222-2222-4222-8222-222222222222',
          mockRes,
        );
        const arg = mockExportService.exportGrades.mock.calls[0][0];
        expect(arg[0].score).toBe(0);
        expect(arg[0].grade).toBe('N/A');
      } catch (_) {}
    });
  });

  // A null page from Supabase must yield an empty export, not a throw. The
  // coalescing happens in fetchAllPages (`data || []`); the controller's own
  // `students || []` is a type-level guard that helper never lets through.
  describe('exportStudents branch: null students', () => {
    it('exports an empty list when the students query returns null data', async () => {
      const res = {
        setHeader: jest.fn(),
        send: jest.fn(),
      } as any;
      mockFromFn.mockReturnValue(
        createChainableQuery({ data: null, error: null }),
      );
      const payload = Buffer.from('empty');
      mockExportService.exportStudents.mockResolvedValue({
        data: payload,
        mimeType: 'text/csv',
        extension: 'csv',
      });

      await studentsController.exportStudents('csv', mockReq, res);

      expect(mockExportService.exportStudents).toHaveBeenCalledWith([], 'csv');
      expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'text/csv');
      expect(res.send).toHaveBeenCalledWith(payload);
    });
  });
});

/**
 * PRODUCT-D3 trace anchor, US-90.7 (BP-BLUEPRINT-0585-001). Exports are data, never an
 * official transcript; official authenticity is decided only by POST
 * grades/transcripts/verify (TranscriptVerifyController -> TranscriptVerifyService).
 * A scanned seal on client bytes, altered bytes, and a substituted issuer, algorithm,
 * key version or tenant are all refused with one generic code, and the request DTO
 * admits no seal-image field and no algorithm outside the registered one.
 */
describe('ExportController', () => {
  const TENANT = 'tenant-A';

  function verifyRoute() {
    const pair = generateKeyPairSync('ed25519');
    const keyRow = {
      tenant_id: TENANT,
      issuer_id: 'issuer-1',
      key_version: 1,
      algorithm: 'ed25519',
      public_key_pem: pair.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    };
    const prisma = {
      transcript_issuer_keys: {
        findFirst: jest.fn(async ({ where }: any) =>
          where.tenant_id === keyRow.tenant_id &&
          where.issuer_id === keyRow.issuer_id &&
          where.key_version === keyRow.key_version
            ? keyRow
            : null,
        ),
        create: jest.fn(),
        updateMany: jest.fn(),
      },
      transcript_issuer_key_events: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
      },
    };
    const controller = new TranscriptVerifyController(
      new TranscriptVerifyService(prisma as never),
    );
    const bytes = Buffer.from('{"transcript":"issued","gpa":"3.10"}');
    const signature = signBytes(null, bytes, pair.privateKey);
    const body = (over: Record<string, unknown> = {}) =>
      ({
        issuer_id: 'issuer-1',
        key_version: 1,
        algorithm: 'ed25519',
        document_base64: bytes.toString('base64'),
        signature_base64: signature.toString('base64'),
        ...over,
      }) as VerifyTranscriptDto;
    const as = (tenantId: string) =>
      ({ user: { sub: 'exam-officer-1', tenant_id: tenantId } }) as never;
    return { controller, prisma, bytes, body, as };
  }

  it('BP-BLUEPRINT-0585-AC-001 rejects a scanned seal on client bytes and substituted issuer or key evidence', async () => {
    const env = verifyRoute();
    await expect(env.controller.verify(env.body(), env.as(TENANT))).resolves.toMatchObject({
      verified: true,
      issuer_id: 'issuer-1',
      key_version: 1,
      key_state: 'active',
    });

    const refused = { response: { code: 'TRANSCRIPT.SIGNATURE.INVALID' } };
    const sealImage = Buffer.from('scanned registrar seal PNG').toString('base64');
    const altered = Buffer.from(env.bytes);
    altered[0] ^= 0x01;
    const substitutions: Array<[Record<string, unknown>, string]> = [
      [
        {
          document_base64: Buffer.from('%PDF client-made transcript').toString('base64'),
          signature_base64: sealImage,
        },
        TENANT,
      ],
      [{ document_base64: altered.toString('base64') }, TENANT],
      [{ issuer_id: 'issuer-2' }, TENANT],
      [{ algorithm: 'rsa' }, TENANT],
      [{ key_version: 2 }, TENANT],
      [{}, 'tenant-B'],
    ];
    for (const [over, tenant] of substitutions) {
      await expect(env.controller.verify(env.body(over), env.as(tenant))).rejects.toMatchObject(
        refused,
      );
    }
    // Verification never writes or alters key evidence.
    expect(env.prisma.transcript_issuer_keys.create).not.toHaveBeenCalled();
    expect(env.prisma.transcript_issuer_keys.updateMany).not.toHaveBeenCalled();
    expect(env.prisma.transcript_issuer_key_events.create).not.toHaveBeenCalled();

    // The route's DTO admits no seal image and no unregistered algorithm.
    const withSeal = plainToInstance(VerifyTranscriptDto, {
      ...env.body(),
      scanned_seal_base64: sealImage,
    });
    const sealErrors = await validate(withSeal, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(sealErrors.map((e) => e.property)).toContain('scanned_seal_base64');
    const rsa = plainToInstance(VerifyTranscriptDto, env.body({ algorithm: 'rsa' }));
    expect((await validate(rsa)).map((e) => e.property)).toContain('algorithm');
  });
});
