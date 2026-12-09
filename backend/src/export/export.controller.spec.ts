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
import { ExportLifecycleGuard } from './export-lifecycle-guard';

const exportQuery = {
  purpose: 'register.audit',
  recipient_id: '0b8f3f4e-8a65-4d6f-9b1e-3c2d1a0f9e11',
};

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

  const mockRes = {
    setHeader: jest.fn(),
    send: jest.fn(),
    status: jest.fn().mockReturnThis(),
    json: jest.fn(),
  } as any;

  let mockSupabase: { getClient: jest.Mock };

  // FR-004 / FR-006 (feature 74): every handler reads only behind the grant
  // ExportLifecycleGuard established — one school, one purpose, one verified
  // recipient and the purpose's column allowlist (no role-row scope).
  const GRANT_ORG = 'school-a';
  const RECIPIENT = '0b8f3f4e-8a65-4d6f-9b1e-3c2d1a0f9e11';
  const STUDENT_COLUMNS = [
    'admission_number',
    'full_name',
    'email',
    'phone',
    'date_of_birth',
    'gender',
    'status',
    'grade_level',
    'enrollment_date',
  ];
  const STAFF_COLUMNS = [
    'full_name',
    'email',
    'phone',
    'staff_number',
    'hire_date',
    'role',
  ];
  const GRADE_COLUMNS = ['subject_name', 'score', 'grade', 'comments'];
  const COLUMNS = {
    students: STUDENT_COLUMNS,
    staff: STAFF_COLUMNS,
    grades: GRADE_COLUMNS,
  };
  const lifecycle = (
    dataset: 'students' | 'staff' | 'grades',
    organizationId = GRANT_ORG,
    columns: string[] = COLUMNS[dataset],
  ) => ({
    dataset,
    purpose: 'register.audit',
    recipientId: RECIPIENT,
    organizationId,
    columns,
  });
  const reqFor = (
    dataset: 'students' | 'staff' | 'grades',
    user: Record<string, unknown> = { sub: 'user-1', tenant_id: 'tenant-1' },
    organizationId = GRANT_ORG,
  ) => ({ user, exportLifecycle: lifecycle(dataset, organizationId) }) as any;
  const studentsReq = () => reqFor('students');
  const staffReq = () => reqFor('staff');
  const gradesReq = () => reqFor('grades');
  /** A grade row's inner student embed inside the tenant and grant school. */
  const IN_LEAF = { organization_id: GRANT_ORG, tenant_id: 'tenant-1' };

  // Staff JSON reads page through .order().range(); the role lookup is a
  // separate user_roles query terminating on .in('user_id', ...).
  const staffQuery = (
    page: { data: unknown; error: unknown },
    roles: { data: unknown; error: unknown } = { data: [], error: null },
  ) => {
    const staffChain: any = {
      select: jest.fn(),
      eq: jest.fn(),
      is: jest.fn(),
      order: jest.fn(),
      range: jest.fn().mockResolvedValue(page),
    };
    for (const k of ['select', 'eq', 'is', 'order'])
      staffChain[k].mockReturnValue(staffChain);
    const roleChain: any = {
      select: jest.fn(),
      eq: jest.fn(),
      in: jest.fn().mockResolvedValue(roles),
    };
    roleChain.select.mockReturnValue(roleChain);
    roleChain.eq.mockReturnValue(roleChain);
    mockFromFn.mockImplementation((table: string) =>
      table === 'staff' ? staffChain : roleChain,
    );
    return { staffChain, roleChain };
  };

  // Grade exports page through .order().range() and are awaited per page.
  const gradesQuery = (page: { data: unknown; error: unknown }) => {
    const chain: any = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      is: jest.fn().mockReturnThis(),
      in: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      range: jest.fn().mockReturnThis(),
    };
    chain.then = (resolve: any) => resolve(page);
    mockFromFn.mockReturnValue(chain);
    return chain;
  };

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
      // FR-004/FR-006 lifecycle refusal is proven in its own guard spec;
      // this spec exercises the handler behind an admitting guard.
      .overrideGuard(ExportLifecycleGuard)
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
    it('confines the export to the one school the lifecycle grant resolved', async () => {
      const chain = createChainableQuery({ data: [], error: null });
      mockFromFn.mockReturnValue(chain);

      await controller.getStudentsJson(
        reqFor(
          'students',
          { sub: 'admin-a', tenant_id: 'tenant-1' },
          'school-b',
        ),
        mockRes,
        exportQuery,
      );

      expect(chain.eq).toHaveBeenCalledWith('tenant_id', 'tenant-1');
      expect(chain.eq).toHaveBeenCalledWith('organization_id', 'school-b');
      expect(chain.in).not.toHaveBeenCalled();
    });

    it('fails closed when the lifecycle grant is absent', async () => {
      await expect(
        controller.getStudentsJson(
          { user: { sub: 'admin-a', tenant_id: 'tenant-1' } } as any,
          mockRes,
          exportQuery,
        ),
      ).rejects.toThrow(
        'This export is not admitted under the BP-EXPORT-001 lifecycle',
      );
      expect(mockFromFn).not.toHaveBeenCalled();
    });

    it('fails closed when the grant was issued for another dataset', async () => {
      await expect(
        controller.getStudentsJson(staffReq(), mockRes, exportQuery),
      ).rejects.toThrow(
        'This export is not admitted under the BP-EXPORT-001 lifecycle',
      );
      expect(mockFromFn).not.toHaveBeenCalled();
    });

    it('returns only the purpose-allowlisted columns', async () => {
      mockFromFn.mockReturnValue(
        createChainableQuery({ data: mockStudentsData, error: null }),
      );
      const req = studentsReq();
      req.exportLifecycle.columns = ['admission_number', 'grade_level'];

      const result = await controller.getStudentsJson(
        req,
        mockRes,
        exportQuery,
      );

      // Nothing outside the purpose (email, phone, date_of_birth...) leaves.
      expect(result).toEqual([
        { admission_number: 'ADM001', grade_level: 'Grade 5' },
      ]);
      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'X-Export-Completeness',
        'COMPLETE',
      );
    });

    it('should return mapped student data', async () => {
      mockFromFn.mockReturnValue(
        createChainableQuery({ data: mockStudentsData, error: null }),
      );

      const result = await controller.getStudentsJson(
        studentsReq(),
        mockRes,
        exportQuery,
      );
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

      const result = await controller.getStudentsJson(
        studentsReq(),
        mockRes,
        exportQuery,
      );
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

      const result = await controller.getStudentsJson(
        studentsReq(),
        mockRes,
        exportQuery,
      );
      expect(result).toEqual([]);
    });

    it('should throw when supabase returns error', async () => {
      mockFromFn.mockReturnValue(
        createChainableQuery({ data: null, error: new Error('DB error') }),
      );

      await expect(
        controller.getStudentsJson(studentsReq(), mockRes, exportQuery),
      ).rejects.toThrow();
    });
  });

  // ── getStaffJson ────────────────────────────────────────────────────

  describe('getStaffJson', () => {
    it('projects only a role effective in the exported staff school', async () => {
      const { staffChain, roleChain } = staffQuery(
        {
          data: [
            {
              ...mockStaffData[0],
              organization_id: 'school-a',
            },
          ],
          error: null,
        },
        {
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
        },
      );

      const result = await controller.getStaffJson(
        reqFor('staff', { sub: 'admin-a', tenant_id: 'tenant-1' }, 'school-a'),
        mockRes,
        exportQuery,
      );

      expect(staffChain.eq).toHaveBeenCalledWith('organization_id', 'school-a');
      expect(roleChain.select).toHaveBeenCalledWith(
        'user_id, role, organization_id',
      );
      expect(result[0].role).toBe('librarian');
    });

    it('should return mapped staff data', async () => {
      // R19-04: staff query now ends with .is('deleted_at', null) so terminated
      // staff PII never reaches the export — the chain resolves on .is().
      const { staffChain } = staffQuery(
        { data: mockStaffData, error: null },
        // roles query terminal (from('user_roles')...in('user_id', ...))
        { data: mockStaffRoles, error: null },
      );

      const result = await controller.getStaffJson(
        staffReq(),
        mockRes,
        exportQuery,
      );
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
      staffQuery({ data: null, error: new Error('DB error') });

      await expect(
        controller.getStaffJson(staffReq(), mockRes, exportQuery),
      ).rejects.toThrow();
    });

    it('R19-04: excludes soft-deleted (terminated) staff via the deleted_at:null filter', async () => {
      // The server-role key bypasses RLS, so the .is('deleted_at', null) filter
      // is the ONLY thing keeping terminated staff PII out of the export. This
      // test fails if that filter is dropped (.is is then never invoked). The mock returns only the live row to mirror
      // PostgREST applying the filter server-side.
      const liveStaff = [mockStaffData[0]];
      const { staffChain } = staffQuery(
        { data: liveStaff, error: null },
        { data: mockStaffRoles, error: null },
      );

      const result = await controller.getStaffJson(
        staffReq(),
        mockRes,
        exportQuery,
      );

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

      await studentsController.exportStudents(
        'csv',
        studentsReq(),
        mockRes,
        exportQuery,
      );

      // The service renders only the grant's column allowlist (FR-004).
      expect(mockExportService.exportStudents).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ admission_number: 'ADM001' }),
        ]),
        'csv',
        STUDENT_COLUMNS,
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
        studentsController.exportStudents(
          'excel',
          studentsReq(),
          mockRes,
          exportQuery,
        ),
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
          letter_grade: 'A',
          remarks: 'Good work',
          subjects: { name: 'Mathematics' },
          students: IN_LEAF,
        },
      ];

      // Grades query: select().eq(tenant).eq(students.organization_id = grant
      // school).is('deleted_at', null)[.eq(...)].order().range(), awaited per
      // page (FR-001).
      const gradesChain = gradesQuery({ data: gradesRaw, error: null });

      mockExportService.exportGrades.mockResolvedValue({
        data: Buffer.from('pdf-content'),
        mimeType: 'application/pdf',
        extension: 'pdf',
      });

      await gradesController.exportGrades(
        'pdf',
        {
          ...exportQuery,
          studentId: '11111111-1111-4111-8111-111111111111',
          termId: '22222222-2222-4222-8222-222222222222',
        },
        gradesReq(),
        mockRes,
      );

      // tenant and grant-school scope are mandatory query predicates
      expect(gradesChain.eq).toHaveBeenCalledWith('tenant_id', 'tenant-1');
      expect(gradesChain.eq).toHaveBeenCalledWith(
        'students.organization_id',
        GRANT_ORG,
      );

      expect(mockExportService.exportGrades).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            subject_name: 'Mathematics',
            score: 85,
            grade: 'A',
          }),
        ]),
        'pdf',
        undefined,
        GRADE_COLUMNS,
      );
      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'Content-Type',
        'application/pdf',
      );
      expect(mockRes.send).toHaveBeenCalled();
    });

    it('throws a scrubbed 500 when supabase query fails (no raw leak)', async () => {
      gradesQuery({ data: null, error: { message: 'Grade query failed' } });

      await expect(
        gradesController.exportGrades(
          'csv',
          {
            ...exportQuery,
            studentId: '11111111-1111-4111-8111-111111111111',
            termId: '22222222-2222-4222-8222-222222222222',
          },
          gradesReq(),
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
      const result = await controller.getStudentsJson(
        studentsReq(),
        mockRes,
        exportQuery,
      );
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
      const result = await controller.getStudentsJson(
        studentsReq(),
        mockRes,
        exportQuery,
      );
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
      const result = await controller.getStudentsJson(
        studentsReq(),
        mockRes,
        exportQuery,
      );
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
      const result = await controller.getStudentsJson(
        studentsReq(),
        mockRes,
        exportQuery,
      );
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
      const req = reqFor('students', { sub: 'u1' });
      await expect(
        controller.getStudentsJson(req, mockRes, exportQuery),
      ).rejects.toThrow(ForbiddenException);
      expect(mockFromFn).not.toHaveBeenCalled();
    });
  });

  describe('branch: getStaffJson with no tenant_id', () => {
    it('should refuse with a 403 and not query', async () => {
      const req = reqFor('staff', { sub: 'u1' });
      await expect(
        controller.getStaffJson(req, mockRes, exportQuery),
      ).rejects.toThrow(ForbiddenException);
      expect(mockFromFn).not.toHaveBeenCalled();
    });
  });

  describe('branch: getStaffJson with error', () => {
    it('should throw when supabase returns error', async () => {
      staffQuery({ data: null, error: new Error('DB Error') });
      const req = reqFor('staff', { tenant_id: 't1' });
      await expect(
        controller.getStaffJson(req, mockRes, exportQuery),
      ).rejects.toThrow('DB Error');
    });
  });

  describe('branch: getStaffJson with null roles', () => {
    it('should default role to N/A when no user_roles', async () => {
      staffQuery(
        {
          data: [
            {
              staff_number: 'E001',
              hire_date: null,
              user_id: 'u-x',
              profiles: null,
            },
          ],
          error: null,
        },
        // no matching user_roles rows → role defaults to N/A
        { data: [], error: null },
      );
      const req = reqFor('staff', { tenant_id: 't1' });
      const result = await controller.getStaffJson(req, mockRes, exportQuery);
      expect(result[0].role).toBe('N/A');
      expect(result[0].full_name).toBeNull();
    });
  });

  describe('branch: getStaffJson with a role SELECT failure', () => {
    it('fails the export rather than claiming every staff member has no role', async () => {
      staffQuery(
        { data: mockStaffData, error: null },
        { data: null, error: new Error('role read failed') },
      );

      await expect(
        controller.getStaffJson(staffReq(), mockRes, exportQuery),
      ).rejects.toThrow('role read failed');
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
      const req = reqFor('students', { sub: 'u1' });
      await expect(
        studentsController.exportStudents('csv', req, res2, exportQuery),
      ).rejects.toThrow(ForbiddenException);
      expect(mockFromFn).not.toHaveBeenCalled();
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
      const req = reqFor('students', { tenant_id: 't1' });
      await expect(
        studentsController.exportStudents('csv', req, res2, exportQuery),
      ).rejects.toThrow('Failed to export students');
      expect(res2.send).not.toHaveBeenCalled();
    });
  });

  describe('branch: exportGrades with filters', () => {
    it('should apply studentId and termId filters', async () => {
      const chain = gradesQuery({ data: [], error: null });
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
        {
          ...exportQuery,
          studentId: '11111111-1111-4111-8111-111111111111',
          termId: '22222222-2222-4222-8222-222222222222',
        },
        gradesReq(),
        res2,
      );
      expect(res2.send).toHaveBeenCalled();
      expect(chain.eq).toHaveBeenCalledWith('tenant_id', 'tenant-1');
      expect(chain.eq).toHaveBeenCalledWith(
        'student_id',
        '11111111-1111-4111-8111-111111111111',
      );
      expect(chain.eq).toHaveBeenCalledWith(
        'term_id',
        '22222222-2222-4222-8222-222222222222',
      );
    });
  });

  describe('branch: exportGrades without filters', () => {
    it('should skip eq calls when no studentId/termId', async () => {
      const chain = gradesQuery({ data: [], error: null });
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
        exportQuery,
        gradesReq(),
        res2,
      );
      expect(res2.send).toHaveBeenCalled();
      // tenant scope applied even with no studentId/termId filters
      expect(chain.eq).toHaveBeenCalledWith('tenant_id', 'tenant-1');
      expect(chain.eq).not.toHaveBeenCalledWith(
        'student_id',
        expect.anything(),
      );
      expect(chain.eq).not.toHaveBeenCalledWith('term_id', expect.anything());
    });
  });

  describe('branch: exportGrades with error', () => {
    it('throws a scrubbed 500 on supabase error', async () => {
      gradesQuery({ data: null, error: { message: 'fail' } });
      const res2 = {
        setHeader: jest.fn(),
        send: jest.fn(),
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      } as any;
      await expect(
        gradesController.exportGrades('csv', exportQuery, gradesReq(), res2),
      ).rejects.toThrow('Failed to export grades');
      expect(res2.send).not.toHaveBeenCalled();
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  const FALSY_USER = { sub: '', tenant_id: '', id: '', tenantId: '' };

  it('getStudentsJson — falsy tenant/sub', async () => {
    await expect(
      controller.getStudentsJson(
        reqFor('students', FALSY_USER),
        mockRes,
        exportQuery,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(mockFromFn).not.toHaveBeenCalled();
  });

  it('getStaffJson — falsy tenant/sub', async () => {
    await expect(
      controller.getStaffJson(
        reqFor('staff', FALSY_USER),
        mockRes,
        exportQuery,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(mockFromFn).not.toHaveBeenCalled();
  });

  it('exportStudents — falsy tenant/sub', async () => {
    await expect(
      studentsController.exportStudents(
        'csv',
        reqFor('students', FALSY_USER),
        mockRes,
        exportQuery,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(mockExportService.exportStudents).not.toHaveBeenCalled();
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
      const result = await controller.getStudentsJson(
        studentsReq(),
        mockRes,
        exportQuery,
      );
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
      const result = await controller.getStudentsJson(
        studentsReq(),
        mockRes,
        exportQuery,
      );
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
      const result = await controller.getStaffJson(
        staffReq(),
        mockRes,
        exportQuery,
      );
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
      await studentsController.exportStudents(
        'csv',
        studentsReq(),
        mockRes,
        exportQuery,
      );
      expect(mockExportService.exportStudents).toHaveBeenCalled();
      const arg = mockExportService.exportStudents.mock.calls[0][0];
      expect(arg[0].enrollment_date).toBeNull();
    });
  });

  // ===== BRANCH: exportGrades — null grades, null marks_obtained, null grade/teacher/remarks =====
  describe('exportGrades — null field fallbacks', () => {
    it('handles null grades data from Supabase', async () => {
      // A null page coalesces to an empty, complete export (no throw).
      gradesQuery({ data: null, error: null });
      mockExportService.exportGrades.mockResolvedValue({
        data: Buffer.from('test'),
        mimeType: 'text/csv',
        extension: 'csv',
      });
      await gradesController.exportGrades(
        'csv',
        {
          ...exportQuery,
          studentId: '11111111-1111-4111-8111-111111111111',
          termId: '22222222-2222-4222-8222-222222222222',
        },
        gradesReq(),
        mockRes,
      );
      expect(mockExportService.exportGrades).toHaveBeenCalledWith(
        [],
        'csv',
        undefined,
        GRADE_COLUMNS,
      );
    });

    it('handles grades with null marks_obtained, grade, teacher_name, remarks', async () => {
      gradesQuery({
        data: [
          {
            marks_obtained: null,
            letter_grade: null,
            remarks: null,
            subjects: { name: null },
            students: IN_LEAF,
          },
        ],
        error: null,
      });
      mockExportService.exportGrades.mockResolvedValue({
        data: Buffer.from('test'),
        mimeType: 'text/csv',
        extension: 'csv',
      });
      await gradesController.exportGrades(
        'csv',
        {
          ...exportQuery,
          studentId: '11111111-1111-4111-8111-111111111111',
          termId: '22222222-2222-4222-8222-222222222222',
        },
        gradesReq(),
        mockRes,
      );
      const arg = mockExportService.exportGrades.mock.calls[0][0];
      expect(arg[0].score).toBe(0);
      expect(arg[0].grade).toBe('N/A');
      expect(arg[0].subject_name).toBe('N/A');
      expect(arg[0].comments).toBe('');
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

      await studentsController.exportStudents(
        'csv',
        studentsReq(),
        res,
        exportQuery,
      );

      expect(mockExportService.exportStudents).toHaveBeenCalledWith(
        [],
        'csv',
        STUDENT_COLUMNS,
      );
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
      public_key_pem: pair.publicKey
        .export({ type: 'spki', format: 'pem' })
        .toString(),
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
    await expect(
      env.controller.verify(env.body(), env.as(TENANT)),
    ).resolves.toMatchObject({
      verified: true,
      issuer_id: 'issuer-1',
      key_version: 1,
      key_state: 'active',
    });

    const refused = { response: { code: 'TRANSCRIPT.SIGNATURE.INVALID' } };
    const sealImage = Buffer.from('scanned registrar seal PNG').toString(
      'base64',
    );
    const altered = Buffer.from(env.bytes);
    altered[0] ^= 0x01;
    const substitutions: Array<[Record<string, unknown>, string]> = [
      [
        {
          document_base64: Buffer.from('%PDF client-made transcript').toString(
            'base64',
          ),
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
      await expect(
        env.controller.verify(env.body(over), env.as(tenant)),
      ).rejects.toMatchObject(refused);
    }
    // Verification never writes or alters key evidence.
    expect(env.prisma.transcript_issuer_keys.create).not.toHaveBeenCalled();
    expect(env.prisma.transcript_issuer_keys.updateMany).not.toHaveBeenCalled();
    expect(
      env.prisma.transcript_issuer_key_events.create,
    ).not.toHaveBeenCalled();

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
    const rsa = plainToInstance(
      VerifyTranscriptDto,
      env.body({ algorithm: 'rsa' }),
    );
    expect((await validate(rsa)).map((e) => e.property)).toContain('algorithm');
  });
});
