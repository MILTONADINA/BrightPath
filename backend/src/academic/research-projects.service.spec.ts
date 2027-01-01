import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ResearchProjectsService } from './research-projects.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ResearchProjectsService', () => {
  let service: ResearchProjectsService;

  const mockPrisma = {
    academic_programs: {
      findFirst: jest.fn().mockResolvedValue({ id: 'academic-1' }),
    },
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    student_program_enrollments: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    research_projects: {
      findMany: jest.fn(),
      count: jest.fn().mockResolvedValue(1),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    mockPrisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
      fn(mockPrisma),
    );
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ResearchProjectsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(ResearchProjectsService);
    // Default: any supervisor/co-supervisor staff id resolves within the tenant.
    // Cross-tenant regression cases override this to null.
    // staff.user_id is not null: the appointee is someone other than the caller.
    mockPrisma.staff.findFirst.mockResolvedValue({
      id: 'staff-in-tenant',
      user_id: 'another-user',
    });
  });

  afterEach(() => jest.clearAllMocks());

  const dto = {
    academic_program_id: 'academic-1',
    title: 'Thesis',
    research_type: 'thesis',
    student_program_enrollment_id: 'enr-1',
    supervisor_id: 'sup-1',
    keywords: ['ai', 'edu'],
  };
  const enrollmentRow = (id = 'enr-1') => ({
    id,
    students: { organization_id: 'org-1' },
    programs: { organization_id: 'org-1' },
  });
  const projectRow = (id = 'rp-9', enrollmentId = 'enr-1') => ({
    id,
    student_program_enrollment_id: enrollmentId,
    student_program_enrollments: {
      programs: { organization_id: 'org-1' },
    },
  });
  const enrollmentSelect = {
    id: true,
    students: { select: { organization_id: true } },
    programs: { select: { organization_id: true } },
  };

  it('creates a project scoped to the caller tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(
      enrollmentRow(),
    );
    mockPrisma.research_projects.create.mockResolvedValue({ id: 'rp-1' });

    await service.create('user-1', dto);

    expect(
      mockPrisma.student_program_enrollments.findFirst,
    ).toHaveBeenCalledWith({
      where: {
        id: 'enr-1',
        tenant_id: 't-1',
        students: { deleted_at: null },
      },
      select: enrollmentSelect,
    });
    const arg = mockPrisma.research_projects.create.mock.calls[0][0];
    expect(arg.data.tenant_id).toBe('t-1');
    expect(arg.data.academic_program_id).toBe('academic-1');
    mockPrisma.academic_programs.findFirst.mockResolvedValueOnce(null);
    await expect(service.create('user-1', dto)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('rejects a caller without a tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(service.create('user-1', dto)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('rejects a parent enrollment from another tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(null);
    await expect(service.create('user-1', dto)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('rejects a retained enrollment whose student is soft-deleted', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    // The live-student relation filter makes a retained academic-history row
    // resolve to null; creating fresh work for the withdrawn student must stop.
    mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(null);

    await expect(service.create('user-1', dto)).rejects.toThrow(
      NotFoundException,
    );
    expect(
      mockPrisma.student_program_enrollments.findFirst,
    ).toHaveBeenCalledWith({
      where: {
        id: 'enr-1',
        tenant_id: 't-1',
        students: { deleted_at: null },
      },
      select: enrollmentSelect,
    });
    expect(mockPrisma.research_projects.create).not.toHaveBeenCalled();
  });

  it('does not delete another tenant project (count 0 -> 404)', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.research_projects.deleteMany.mockResolvedValue({ count: 0 });
    await expect(service.remove('rp-x', 'user-1')).rejects.toThrow(
      NotFoundException,
    );
    expect(mockPrisma.research_projects.deleteMany).toHaveBeenCalledWith({
      where: { id: 'rp-x', tenant_id: 't-1' },
    });
  });

  it('rejects findAll when the profile has no tenant_id', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.findAll('user-1')).rejects.toThrow(ForbiddenException);
  });

  it('INV-TRUTH-004: 201 rows give a newest-first page of 100 with hasMore and a continuation', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    const rows = Array.from({ length: 201 }, (_, i) => ({
      id: `rp-${i}`,
      created_at: new Date(2026, 0, 1, 0, 0, i),
      student_program_enrollments: null,
    }));
    mockPrisma.research_projects.findMany.mockImplementationOnce(
      async (args: { take: number }) => rows.slice(0, args.take),
    );
    mockPrisma.research_projects.count.mockResolvedValueOnce(201);

    const first = await service.findAll('user-1');

    expect(first.data).toHaveLength(100);
    expect(first.meta).toMatchObject({ total: 201, limit: 100, hasMore: true });
    expect(first.meta.nextCursor).toEqual(expect.any(String));
    expect(mockPrisma.research_projects.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 't-1' }),
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: 101,
      }),
    );
    // The count uses the SAME where as the page (school scope included).
    expect(mockPrisma.research_projects.count).toHaveBeenLastCalledWith({
      where: mockPrisma.research_projects.findMany.mock.calls[0][0].where,
    });
    // The continuation starts at the first unreturned row (rp-100).
    mockPrisma.research_projects.findMany.mockResolvedValueOnce([]);
    await service.findAll('user-1', { after: first.meta.nextCursor ?? '' });
    expect(mockPrisma.research_projects.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ cursor: { id: 'rp-100' }, skip: 0 }),
    );
  });

  it('lists projects scoped to the caller tenant, shaping relations', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.research_projects.findMany.mockResolvedValue([
      {
        id: 'rp-1',
        staff_research_projects_supervisor_idTostaff: {
          id: 'sup-1',
          profiles: { full_name: 'Dr Ada' },
        },
        staff_research_projects_co_supervisor_idTostaff: null,
        student_program_enrollments: {
          id: 'enr-1',
          tenant_id: 't-1',
          registration_number: 'R1',
        },
      },
    ]);
    const res = await service.findAll('user-1');
    // Raw relation keys are remapped to supervisor/co_supervisor for the portal.
    // The enrollment's tenant_id is an ownership proof, not part of the shape.
    expect(res.data[0]).toEqual({
      id: 'rp-1',
      supervisor: { id: 'sup-1', profiles: { full_name: 'Dr Ada' } },
      co_supervisor: null,
      student_program_enrollments: { id: 'enr-1', registration_number: 'R1' },
    });
    expect(mockPrisma.research_projects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 't-1',
          AND: expect.arrayContaining([
            { student_program_enrollments: { is: { tenant_id: 't-1' } } },
          ]),
        }),
        include: expect.any(Object),
      }),
    );
  });

  it('applies create defaults when optional fields are omitted', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(
      enrollmentRow(),
    );
    mockPrisma.research_projects.create.mockResolvedValue({ id: 'rp-2' });
    await service.create('user-1', {
      academic_program_id: 'academic-1',
      title: 'T',
      research_type: 'thesis',
      student_program_enrollment_id: 'enr-1',
      supervisor_id: 'sup-1',
    } as never);
    const arg = mockPrisma.research_projects.create.mock.calls[0][0];
    expect(arg.data.abstract).toBeNull();
    expect(arg.data.co_supervisor_id).toBeNull();
    expect(arg.data.status).toBe('proposal');
    expect(arg.data.proposal_date).toBeNull();
    expect(arg.data.keywords).toEqual([]);
  });

  it('parses proposal_date when provided on create', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(
      enrollmentRow(),
    );
    mockPrisma.research_projects.create.mockResolvedValue({ id: 'rp-3' });
    await service.create('user-1', {
      ...dto,
      proposal_date: '2026-01-15',
      status: 'active',
      abstract: 'abc',
      co_supervisor_id: 'co-1',
    } as never);
    const arg = mockPrisma.research_projects.create.mock.calls[0][0];
    expect(arg.data.proposal_date).toBeInstanceOf(Date);
    expect(arg.data.status).toBe('active');
  });

  it('404s an update for a project in another tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.research_projects.findFirst.mockResolvedValue(null);
    await expect(
      service.update('rp-x', 'user-1', { title: 'New' } as never),
    ).rejects.toThrow(NotFoundException);
    expect(mockPrisma.research_projects.update).not.toHaveBeenCalled();
  });

  it('updates an existing project, parsing supplied dates', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.research_projects.findFirst.mockResolvedValue(projectRow());
    mockPrisma.research_projects.update.mockResolvedValue({ id: 'rp-9' });
    await service.update('rp-9', 'user-1', {
      title: 'New',
      proposal_date: '2026-02-01',
      submission_date: '2026-06-01',
    } as never);
    const arg = mockPrisma.research_projects.update.mock.calls[0][0];
    // The write itself carries the principal-derived tenant, so a row that
    // moved tenant between the scoped read and the write is never updated.
    expect(arg.where).toEqual({ id: 'rp-9', tenant_id: 't-1' });
    expect(arg.data.proposal_date).toBeInstanceOf(Date);
    expect(arg.data.submission_date).toBeInstanceOf(Date);
  });

  it('leaves dates undefined on update when not supplied', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.research_projects.findFirst.mockResolvedValue(
      projectRow('rp-10'),
    );
    mockPrisma.research_projects.update.mockResolvedValue({ id: 'rp-10' });
    await service.update('rp-10', 'user-1', { status: 'done' } as never);
    const arg = mockPrisma.research_projects.update.mock.calls[0][0];
    expect(arg.data.proposal_date).toBeUndefined();
    expect(arg.data.submission_date).toBeUndefined();
  });

  it('removes an existing project (count > 0)', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.research_projects.deleteMany.mockResolvedValue({ count: 1 });
    const res = await service.remove('rp-1', 'user-1');
    expect(res).toEqual({ success: true });
  });

  describe('cross-tenant (co-)supervisor FK guard (R32-01)', () => {
    it('create: validates the supervisor against the caller tenant before writing', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(
        enrollmentRow(),
      );
      mockPrisma.research_projects.create.mockResolvedValue({ id: 'rp-1' });

      await service.create('user-1', dto);

      expect(mockPrisma.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'sup-1',
          tenant_id: 't-1',
          organization_id: 'org-1',
          deleted_at: null,
        },
        select: { id: true },
      });
    });

    it('create: 404s when supervisor_id belongs to another tenant (no write)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(
        enrollmentRow(),
      );
      // Supervisor is a foreign-tenant staff id -> tenant-scoped lookup misses.
      mockPrisma.staff.findFirst.mockResolvedValue(null);

      await expect(service.create('user-1', dto)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockPrisma.research_projects.create).not.toHaveBeenCalled();
    });

    it('create: 404s when co_supervisor_id belongs to another tenant (no write)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(
        enrollmentRow(),
      );
      // First call (supervisor) resolves in-tenant; second (co-supervisor) is foreign.
      mockPrisma.staff.findFirst
        .mockResolvedValueOnce({ id: 'sup-1' })
        .mockResolvedValueOnce(null);

      await expect(
        service.create('user-1', { ...dto, co_supervisor_id: 'co-foreign' }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.staff.findFirst).toHaveBeenNthCalledWith(2, {
        where: {
          id: 'co-foreign',
          tenant_id: 't-1',
          organization_id: 'org-1',
          deleted_at: null,
        },
        select: { id: true },
      });
      expect(mockPrisma.research_projects.create).not.toHaveBeenCalled();
    });

    it('create: a valid in-tenant supervisor proceeds to write', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(
        enrollmentRow(),
      );
      mockPrisma.staff.findFirst.mockResolvedValue({
        id: 'sup-1',
        user_id: 'another-user',
      });
      mockPrisma.research_projects.create.mockResolvedValue({ id: 'rp-ok' });

      await service.create('user-1', dto);
      expect(mockPrisma.research_projects.create).toHaveBeenCalledTimes(1);
    });

    it('update: 404s when supervisor_id belongs to another tenant (no write)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.research_projects.findFirst.mockResolvedValue(projectRow());
      mockPrisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.update('rp-9', 'user-1', {
          supervisor_id: 'sup-foreign',
        } as never),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'sup-foreign',
          tenant_id: 't-1',
          organization_id: 'org-1',
          deleted_at: null,
        },
        select: { id: true },
      });
      expect(mockPrisma.research_projects.update).not.toHaveBeenCalled();
    });

    it('update: 404s when co_supervisor_id belongs to another tenant (no write)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.research_projects.findFirst.mockResolvedValue(projectRow());
      mockPrisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.update('rp-9', 'user-1', {
          co_supervisor_id: 'co-foreign',
        } as never),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.research_projects.update).not.toHaveBeenCalled();
    });

    it('update: skips the staff guard when neither supervisor field is supplied', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.research_projects.findFirst.mockResolvedValue(projectRow());
      mockPrisma.research_projects.update.mockResolvedValue({ id: 'rp-9' });

      await service.update('rp-9', 'user-1', { status: 'done' } as never);
      expect(mockPrisma.staff.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.research_projects.update).toHaveBeenCalledTimes(1);
    });

    it('update: a valid in-tenant supervisor proceeds to write', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.research_projects.findFirst.mockResolvedValue(projectRow());
      mockPrisma.staff.findFirst.mockResolvedValue({
        id: 'sup-1',
        user_id: 'another-user',
      });
      mockPrisma.research_projects.update.mockResolvedValue({ id: 'rp-9' });

      await service.update('rp-9', 'user-1', {
        supervisor_id: 'sup-1',
      } as never);
      expect(mockPrisma.research_projects.update).toHaveBeenCalledTimes(1);
    });
  });

  // The portal always resends student_program_enrollment_id on PATCH; the DTO
  // now accepts it and the service tenant-scopes the re-anchor target.
  describe('re-anchor enrollment on update (portal always resends the FK)', () => {
    it('does not revalidate an unchanged retained enrollment on an unrelated edit', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.research_projects.findFirst.mockResolvedValue(
        projectRow('rp-9', 'enr-retained'),
      );
      // A withdrawn student's retained enrollment no longer passes the live
      // lookup. Keeping the same FK must still allow historical metadata edits.
      mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(null);
      mockPrisma.research_projects.update.mockResolvedValue({ id: 'rp-9' });

      await service.update('rp-9', 'user-1', {
        title: 'Corrected historical title',
        student_program_enrollment_id: 'enr-retained',
      } as never);

      expect(mockPrisma.research_projects.findFirst).toHaveBeenCalledWith({
        where: { id: 'rp-9', tenant_id: 't-1' },
        select: {
          id: true,
          student_program_enrollment_id: true,
          supervisor_id: true,
          co_supervisor_id: true,
          student_program_enrollments: {
            select: {
              programs: { select: { organization_id: true } },
            },
          },
        },
      });
      expect(
        mockPrisma.student_program_enrollments.findFirst,
      ).not.toHaveBeenCalled();
      expect(mockPrisma.research_projects.update).toHaveBeenCalledTimes(1);
    });

    it('accepts the in-tenant enrollment and writes it through', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.research_projects.findFirst.mockResolvedValue(projectRow());
      mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(
        enrollmentRow('enr-2'),
      );
      mockPrisma.research_projects.update.mockResolvedValue({ id: 'rp-9' });

      await service.update('rp-9', 'user-1', {
        title: 'Edited',
        student_program_enrollment_id: 'enr-2',
      } as never);

      expect(
        mockPrisma.student_program_enrollments.findFirst,
      ).toHaveBeenCalledWith({
        where: {
          id: 'enr-2',
          tenant_id: 't-1',
          students: { deleted_at: null },
        },
        select: enrollmentSelect,
      });
      const arg = mockPrisma.research_projects.update.mock.calls[0][0];
      expect(arg.data.student_program_enrollment_id).toBe('enr-2');
    });

    it('404s when the re-anchor enrollment belongs to another tenant (no write)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.research_projects.findFirst.mockResolvedValue(projectRow());
      mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(null);

      await expect(
        service.update('rp-9', 'user-1', {
          student_program_enrollment_id: 'enr-foreign',
        } as never),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.research_projects.update).not.toHaveBeenCalled();
    });

    it('404s when re-anchoring to a soft-deleted student (no write)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.research_projects.findFirst.mockResolvedValue(projectRow());
      mockPrisma.student_program_enrollments.findFirst.mockResolvedValue(null);

      await expect(
        service.update('rp-9', 'user-1', {
          student_program_enrollment_id: 'enr-withdrawn',
        } as never),
      ).rejects.toThrow(NotFoundException);
      expect(
        mockPrisma.student_program_enrollments.findFirst,
      ).toHaveBeenCalledWith({
        where: {
          id: 'enr-withdrawn',
          tenant_id: 't-1',
          students: { deleted_at: null },
        },
        select: enrollmentSelect,
      });
      expect(mockPrisma.research_projects.update).not.toHaveBeenCalled();
    });

    it('skips the enrollment lookup when the FK is not supplied', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.research_projects.findFirst.mockResolvedValue(projectRow());
      mockPrisma.research_projects.update.mockResolvedValue({ id: 'rp-9' });

      await service.update('rp-9', 'user-1', { status: 'done' } as never);
      expect(
        mockPrisma.student_program_enrollments.findFirst,
      ).not.toHaveBeenCalled();
    });
  });
});
