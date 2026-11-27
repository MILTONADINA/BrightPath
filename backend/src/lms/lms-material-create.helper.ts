import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { CourseMaterialView } from './lms-materials-create.service';
import { assertLmsVideoContract } from './lms-video-contract.guard';

export async function resolveMaterialOrganizationId(
  prisma: PrismaService,
  tenantId: string,
  targetOrganizationId: string | null,
): Promise<string> {
  if (targetOrganizationId) return targetOrganizationId;
  const organizations = await prisma.organizations.findMany({
    where: { tenant_id: tenantId },
    select: { id: true },
    orderBy: { id: 'asc' },
    take: 2,
  });
  if (organizations.length === 0) {
    throw new BadRequestException('No organization exists for this tenant');
  }
  if (organizations.length !== 1) {
    throw new BadRequestException(
      'A class or school-bound subject is required in a multi-school tenant',
    );
  }
  return organizations[0].id;
}

type CreatedMaterial = Prisma.course_materialsGetPayload<object>;

export function mapCreatedCourseMaterial(
  created: CreatedMaterial,
): CourseMaterialView {
  const view: CourseMaterialView = {
    id: created.id,
    tenant_id: created.tenant_id,
    organization_id: created.organization_id,
    course_id: created.course_id,
    subject_id: created.subject_id,
    class_id: created.class_id,
    title: created.title,
    description: created.description,
    material_type: created.material_type,
    file_url: created.file_url,
    external_url: created.external_url,
    file_size_bytes:
      created.file_size_bytes == null ? null : Number(created.file_size_bytes),
    duration_seconds: created.duration_seconds,
    uploaded_by: created.uploaded_by,
    visibility: created.visibility || 'students_only',
    category: created.category,
    description_locale: created.description_locale,
    source_kind: created.source_kind,
    publication_state: created.publication_state,
    publication_version_no: created.publication_version_no,
    display_order: created.display_order,
    created_at: created.created_at.toISOString(),
    updated_at: created.updated_at.toISOString(),
  };
  // FR-005: never serialize a join secret or raw recording/storage URL.
  assertLmsVideoContract(view, 'course_material');
  return view;
}
