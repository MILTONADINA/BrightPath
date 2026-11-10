import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { SubjectsController } from './subjects.controller';
import { SubjectOptionGroupsService } from './subject-option-groups.service';
import { PrismaService } from '../prisma/prisma.service';

/*
 * Regression spec for the subject by-id read (INV-TENANCY-013). Assertions are
 * carried over verbatim from academic-convergence-contracts.repro.spec.ts.
 */

const TENANT = 'tenant-1';
const SUBJECT_ID = '33333333-3333-4333-8333-333333333333';

describe('subject by-id read: missing or out-of-tenant is 404 (INV-TENANCY-013)', () => {
  const prisma = { subjects: { findFirst: jest.fn() } };

  async function build() {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SubjectsController],
      providers: [
        { provide: PrismaService, useValue: prisma },
        { provide: SubjectOptionGroupsService, useValue: {} },
      ],
    }).compile();
    return module.get(SubjectsController);
  }

  afterEach(() => jest.clearAllMocks());

  it('a subject id absent from the caller tenant rejects with 404, not 200 null', async () => {
    prisma.subjects.findFirst.mockResolvedValue(null);
    const controller = await build();
    const req = { user: { sub: 'u1', tenant_id: TENANT } } as never;
    await expect(controller.findOne(SUBJECT_ID, req)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('a tenant-less caller is refused, not answered with a 200 null body', async () => {
    const controller = await build();
    const req = { user: { sub: 'u1', tenant_id: null } } as never;
    await expect(controller.findOne(SUBJECT_ID, req)).rejects.toThrow();
  });

  it('positive control: an in-tenant subject is returned, scoped by tenant and id', async () => {
    const row = { id: SUBJECT_ID, tenant_id: TENANT, name: 'Maths' };
    prisma.subjects.findFirst.mockResolvedValue(row);
    const controller = await build();
    const req = {
      user: { sub: 'u1', tenant_id: TENANT },
      // FR-001: the guard resolves the caller's school scope; tenant-wide keeps
      // the tenant-only predicate this control asserts.
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as never;
    await expect(controller.findOne(SUBJECT_ID, req)).resolves.toEqual(row);
    expect(prisma.subjects.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        // FR-013: a quarantined subject (no school) is not a school read.
        where: {
          id: SUBJECT_ID,
          tenant_id: TENANT,
          needs_school_assignment: false,
        },
      }),
    );
  });
});
