import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { liveGuardianLinkWhere } from './parents-live-learners.helper';

@Injectable()
export class ParentsChildrenService {
  constructor(private prisma: PrismaService) {}

  private live(tenantId: string, parentId: string, orgIds?: string[]) {
    return liveGuardianLinkWhere(this.prisma, tenantId, parentId, orgIds);
  }

  async getParentChildren(
    tenantId: string,
    parentId: string,
    organizationIds?: string[],
  ) {
    // FR-012: flag identity.relationships on -> only live guardian learners.
    const live = await this.live(tenantId, parentId, organizationIds);
    const links = await this.prisma.student_guardians.findMany({
      // R128: filter soft-deleted children via the top-level relation where
      // (students is a to-ONE include — Prisma rejects a `where` inside it).
      where: {
        // parentId is a user_id; student_guardians.guardian_id holds a
        // guardians.id, so filtering guardian_id: parentId matched nothing and
        // parents got an EMPTY children list. Filter via the guardians relation
        // on user_id (mirrors parents-consents.service's proven join).
        guardians: { user_id: parentId, tenant_id: tenantId },
        tenant_id: tenantId,
        ...live,
        students: {
          deleted_at: null,
          ...(organizationIds
            ? { organization_id: { in: organizationIds } }
            : {}),
        },
      },
      include: {
        students: {
          include: {
            profiles: { select: { full_name: true } },
            student_enrollments: {
              where: {
                status: { in: ENROLLED_STATUSES },
                tenant_id: tenantId,
                deleted_at: null,
              },
              include: {
                class_sections: {
                  select: {
                    name: true,
                    grade_levels: { select: { name: true } },
                  },
                },
              },
              take: 1,
              orderBy: { created_at: 'desc' },
            },
          },
        },
      },
      take: 500,
    });
    // INV-TRUTH-004: `where.students.deleted_at` already qualifies the final
    // set, so no in-memory narrowing may run after take:500.
    return links.map((l) => ({
      id: l.id,
      student_id: l.student_id,
      full_name: l.students?.profiles?.full_name,
      admission_number: l.students?.admission_number,
      class_name: l.students?.student_enrollments?.[0]?.class_sections?.name,
      grade_level:
        l.students?.student_enrollments?.[0]?.class_sections?.grade_levels
          ?.name,
    }));
  }

  async getParentLinkedStudents(
    tenantId: string,
    parentId: string,
    organizationIds?: string[],
  ) {
    // FR-012: flag identity.relationships on -> only live guardian learners.
    const live = await this.live(tenantId, parentId, organizationIds);
    const links = await this.prisma.student_guardians.findMany({
      // students:{deleted_at:null} drops links to soft-deleted children so a
      // withdrawn/removed student stops appearing in the parent's list.
      where: {
        // parentId is a user_id; student_guardians.guardian_id holds a
        // guardians.id, so filtering guardian_id: parentId matched nothing and
        // parents got an EMPTY children list. Filter via the guardians relation
        // on user_id (mirrors parents-consents.service's proven join).
        guardians: { user_id: parentId, tenant_id: tenantId },
        tenant_id: tenantId,
        ...live,
        students: {
          deleted_at: null,
          ...(organizationIds
            ? { organization_id: { in: organizationIds } }
            : {}),
        },
      },
      // PII clamp: the parent-reachable list only renders id + first/last name.
      // `include:{students:true}` would serialize national_id / date_of_birth /
      // guardian_* to the PARENT caller — project the bare identity fields.
      include: {
        students: { select: { first_name: true, last_name: true } },
      },
      take: 100,
    });
    return links.map((l) => ({
      id: l.student_id,
      first_name: l.students?.first_name ?? '',
      last_name: l.students?.last_name ?? '',
    }));
  }

  async getParentChildrenActive(
    tenantId: string,
    parentId: string,
    organizationIds?: string[],
  ) {
    // FR-012: flag identity.relationships on -> only live guardian learners.
    const live = await this.live(tenantId, parentId, organizationIds);
    const links = await this.prisma.student_guardians.findMany({
      // R128: filter soft-deleted children via the top-level relation where
      // (students is a to-ONE include — Prisma rejects a `where` inside it).
      where: {
        // parentId is a user_id; student_guardians.guardian_id holds a
        // guardians.id, so filtering guardian_id: parentId matched nothing and
        // parents got an EMPTY children list. Filter via the guardians relation
        // on user_id (mirrors parents-consents.service's proven join).
        guardians: { user_id: parentId, tenant_id: tenantId },
        tenant_id: tenantId,
        ...live,
        // INV-TRUTH-004: qualify active children before take:500; filtering the
        // capped rows later let inactive links hide later active children.
        students: {
          deleted_at: null,
          ...(organizationIds
            ? { organization_id: { in: organizationIds } }
            : {}),
          student_enrollments: {
            some: {
              status: { in: ENROLLED_STATUSES },
              tenant_id: tenantId,
              deleted_at: null,
            },
          },
        },
      },
      include: {
        students: {
          include: {
            profiles: { select: { full_name: true } },
            student_enrollments: {
              where: {
                status: { in: ENROLLED_STATUSES },
                tenant_id: tenantId,
                deleted_at: null,
              },
              take: 1,
            },
          },
        },
      },
      take: 500,
    });
    return links.map((l) => ({
      id: l.student_id,
      full_name:
        l.students?.profiles?.full_name ??
        `${l.students?.first_name ?? ''} ${l.students?.last_name ?? ''}`.trim(),
      admission_number: l.students?.admission_number,
    }));
  }
}
