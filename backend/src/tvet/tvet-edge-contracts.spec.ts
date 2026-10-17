import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertCompetencyProgressTarget } from './tvet-assessment-read-helper';
import {
  assertLogbookEntryOwnedBySelf,
  isStudentOnlyCaller,
  ownerContext,
  resolveAttachmentCreateData,
} from './tvet-attachments.helpers';

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';

describe('TVET attachment scope edges', () => {
  it('does not treat a service caller with no roles as a student identity', () => {
    expect(isStudentOnlyCaller([])).toBe(false);
  });

  it('deduplicates explicit school rows while retaining tenant-wide authority', () => {
    expect(
      ownerContext({
        user: { sub: 'user-1', tenant_id: TENANT },
        userRoles: ['teacher'],
        authorizedRoleRows: [
          { role: 'teacher', organization_id: SCHOOL },
          { role: 'teacher', organization_id: SCHOOL },
          { role: 'admin', organization_id: null },
        ],
      }),
    ).toEqual({
      userId: 'user-1',
      userRoles: ['teacher'],
      tenantId: TENANT,
      organizationScope: { tenantWide: true, organizationIds: [SCHOOL] },
    });
  });

  it('hides a missing logbook row from a student-only caller', async () => {
    await expect(
      assertLogbookEntryOwnedBySelf(
        {
          attachment_logbooks: {
            findFirst: jest.fn().mockResolvedValue(null),
          },
        } as unknown as PrismaService,
        { userId: 'student-user', userRoles: ['student'], tenantId: TENANT },
        'logbook-1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a create target outside the route-authorizing school before enrollment lookup', async () => {
    const enrollmentFind = jest.fn();
    await expect(
      resolveAttachmentCreateData(
        {
          students: { findFirst: jest.fn().mockResolvedValue(null) },
          student_program_enrollments: { findFirst: enrollmentFind },
        } as unknown as PrismaService,
        {
          student_id: 'student-1',
          tenant_id: TENANT,
          company_name: 'Industrial Partner',
          start_date: '2026-08-25',
          end_date: '2026-08-26',
        },
        { tenantWide: false, organizationIds: [SCHOOL] },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(enrollmentFind).not.toHaveBeenCalled();
  });
});

describe('TVET competency progress target pairing', () => {
  function prismaWith(
    student: { organization_id: string } | null,
    program: { organization_id: string } | null,
  ): PrismaService {
    return {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: SCHOOL }]),
      },
      students: { findFirst: jest.fn().mockResolvedValue(student) },
      programs: { findFirst: jest.fn().mockResolvedValue(program) },
    } as unknown as PrismaService;
  }

  it('distinguishes missing students, missing programs, and cross-school programs', async () => {
    await expect(
      assertCompetencyProgressTarget(
        prismaWith(null, { organization_id: SCHOOL }),
        TENANT,
        'student-1',
        'program-1',
        'admin-1',
      ),
    ).rejects.toThrow('Student not found');

    await expect(
      assertCompetencyProgressTarget(
        prismaWith({ organization_id: SCHOOL }, null),
        TENANT,
        'student-1',
        'program-1',
        'admin-1',
      ),
    ).rejects.toThrow('Program not found');

    await expect(
      assertCompetencyProgressTarget(
        prismaWith(
          { organization_id: SCHOOL },
          { organization_id: 'school-b' },
        ),
        TENANT,
        'student-1',
        'program-1',
        'admin-1',
      ),
    ).rejects.toThrow('Program not found for student school');
  });
});
