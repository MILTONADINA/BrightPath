import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { examClassScopeWhere } from './exams-scope.helper';

/** Explicit filters are resources, not a way to turn forbidden IDs into empty success. */
export async function requireExamFilters(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  filters: {
    termId?: string;
    classId?: string;
    subjectId?: string;
    sectionId?: string;
  },
) {
  if (filters.termId) {
    const term = await prisma.terms.findFirst({
      where: { id: filters.termId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!term) throw new NotFoundException('Term not found');
  }
  if (filters.classId) {
    const row = await prisma.classes.findFirst({
      where: {
        id: filters.classId,
        tenant_id: tenantId,
        ...examClassScopeWhere(scope),
      },
      select: { id: true },
    });
    if (!row) throw new NotFoundException('Class not found');
  }
  if (filters.subjectId) {
    const row = await prisma.subjects.findFirst({
      where: { id: filters.subjectId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!row) throw new NotFoundException('Subject not found');
  }
  if (filters.sectionId) {
    const row = await prisma.class_sections.findFirst({
      where: {
        id: filters.sectionId,
        tenant_id: tenantId,
        classes: { tenant_id: tenantId, ...examClassScopeWhere(scope) },
      },
      select: { id: true },
    });
    if (!row) throw new NotFoundException('Class section not found');
  }
}
