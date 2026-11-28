import { Test } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ResearchProjectsService } from './research-projects.service';
import { PrismaService } from '../prisma/prisma.service';

/*
 * Regression spec for the research register (official record and tenant
 * isolation). Assertions are carried over verbatim from
 * academic-convergence-records.repro.spec.ts; the positive controls prove the
 * legitimate paths still work.
 */

const TENANT = 'tenant-1';

const adminPrisma = () => ({
  profiles: {
    findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
  },
  user_roles: {
    findMany: jest
      .fn()
      .mockResolvedValue([{ role: 'admin', organization_id: null }]),
  },
});

/** $transaction runs its callback against the same mock, as a real tx client. */
function withTx(prisma: Record<string, unknown>) {
  prisma.$transaction = jest.fn((fn: (tx: unknown) => Promise<unknown>) =>
    fn(prisma),
  );
}

async function build(prisma: unknown) {
  const module = await Test.createTestingModule({
    providers: [
      ResearchProjectsService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return module.get(ResearchProjectsService);
}

describe('research register delete leaves an audit record (official record)', () => {
  it('removing a research project writes an audit record', async () => {
    const prisma = {
      ...adminPrisma(),
      research_projects: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    withTx(prisma);
    const service = await build(prisma);
    await service.remove('rp-1', 'u1');
    expect(prisma.audit_logs.create).toHaveBeenCalled();
  });

  it('positive control: the audit row names the tenant, actor and deleted project', async () => {
    const prisma = {
      ...adminPrisma(),
      research_projects: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    withTx(prisma);
    const service = await build(prisma);
    await service.remove('rp-1', 'u1');
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        user_id: 'u1',
        resource_type: 'research_project',
        resource_id: 'rp-1',
      }),
    });
  });

  it('positive control: a missing project is 404 and writes no audit row', async () => {
    const prisma = {
      ...adminPrisma(),
      research_projects: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    withTx(prisma);
    const service = await build(prisma);
    await expect(service.remove('rp-1', 'u1')).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('a failed audit write is surfaced, not swallowed (INV-SEC-010)', async () => {
    const prisma = {
      ...adminPrisma(),
      research_projects: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      audit_logs: {
        create: jest.fn().mockRejectedValue(new Error('audit down')),
      },
    };
    withTx(prisma);
    const service = await build(prisma);
    await expect(service.remove('rp-1', 'u1')).rejects.toThrow('audit down');
    // Delete and audit share one transaction, so the failure rolls the delete back.
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('feature 77: a project with retained results or review receipts is a 409 and writes no audit row', async () => {
    const prisma = {
      ...adminPrisma(),
      research_projects: {
        deleteMany: jest.fn().mockRejectedValue(
          Object.assign(new Error('Foreign key constraint violated'), {
            code: 'P2003',
          }),
        ),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    withTx(prisma);
    const service = await build(prisma);
    await expect(service.remove('rp-1', 'u1')).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('positive control: any other delete failure is surfaced unchanged', async () => {
    const prisma = {
      ...adminPrisma(),
      research_projects: {
        deleteMany: jest.fn().mockRejectedValue(new Error('database down')),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    withTx(prisma);
    const service = await build(prisma);
    await expect(service.remove('rp-1', 'u1')).rejects.toThrow('database down');
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });
});

describe('research project read is tenant-proofed on embedded relations (INV-TENANCY-004)', () => {
  it('does not return another tenant enrollment embedded through the FK', async () => {
    const foreignEnrollment = {
      id: 'enr-x',
      tenant_id: 'tenant-2',
      registration_number: 'R9',
      students: { profiles: { full_name: 'Outsider Name' } },
      programs: { program_name: 'Foreign' },
    };
    const prisma = {
      ...adminPrisma(),
      // The FK points at a tenant-2 enrollment (FK drift or service_role write).
      // Honour an embedded relation's own tenant predicate, as Prisma does.
      research_projects: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn(
          async (args: {
            include: Record<string, { where?: { tenant_id?: string } }>;
          }) => {
            const rel = args.include.student_program_enrollments;
            const hidden =
              rel?.where?.tenant_id !== undefined &&
              rel.where.tenant_id !== foreignEnrollment.tenant_id;
            return [
              {
                id: 'rp-1',
                tenant_id: TENANT,
                student_program_enrollment_id: 'enr-x',
                student_program_enrollments: hidden ? null : foreignEnrollment,
                staff_research_projects_supervisor_idTostaff: null,
                staff_research_projects_co_supervisor_idTostaff: null,
              },
            ];
          },
        ),
      },
    };
    const service = await build(prisma);
    const rows = await service.findAll('u1');
    expect(JSON.stringify(rows)).not.toContain('Outsider Name');
  });

  it('positive control: an enrollment of the caller tenant is still embedded, without the tenant field', async () => {
    const ownEnrollment = {
      id: 'enr-1',
      tenant_id: TENANT,
      registration_number: 'R1',
      students: { profiles: { full_name: 'Own Student' } },
      programs: { program_name: 'Home' },
    };
    const prisma = {
      ...adminPrisma(),
      research_projects: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'rp-2',
            tenant_id: TENANT,
            student_program_enrollment_id: 'enr-1',
            student_program_enrollments: ownEnrollment,
            staff_research_projects_supervisor_idTostaff: null,
            staff_research_projects_co_supervisor_idTostaff: null,
          },
        ]),
      },
    };
    const service = await build(prisma);
    const rows = await service.findAll('u1');
    expect(rows.data[0].student_program_enrollments).toEqual({
      id: 'enr-1',
      registration_number: 'R1',
      students: { profiles: { full_name: 'Own Student' } },
      programs: { program_name: 'Home' },
    });
  });

  it('positive control: the read predicate carries the tenant on the project and its enrollment', async () => {
    const prisma = {
      ...adminPrisma(),
      research_projects: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const service = await build(prisma);
    await service.findAll('u1');
    expect(prisma.research_projects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          AND: expect.arrayContaining([
            { student_program_enrollments: { is: { tenant_id: TENANT } } },
          ]),
        }),
      }),
    );
  });
});
