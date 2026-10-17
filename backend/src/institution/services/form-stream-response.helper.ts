import { PrismaService } from '../../prisma/prisma.service';

interface FormStreamSectionRow {
  id: string;
  tenant_id: string;
  academic_year_id: string | null;
  name: string;
  class_teacher_id: string | null;
  capacity: number | null;
  is_active: boolean;
  created_at: Date;
}

export interface FormStreamResponse {
  id: string;
  tenant_id: string;
  academic_year_id: string;
  form_level: number;
  stream_name: string;
  class_teacher_id?: string;
  class_teacher_name: string | null;
  max_capacity?: number;
  is_active: boolean;
  created_at: string;
}

export async function buildFormStreamResponses(
  prisma: PrismaService,
  tenantId: string,
  sections: FormStreamSectionRow[],
): Promise<FormStreamResponse[]> {
  const teacherIds = [
    ...new Set(
      sections.flatMap(({ class_teacher_id }) =>
        class_teacher_id ? [class_teacher_id] : [],
      ),
    ),
  ];

  // INV-CONTRACT-004: class_sections stores only a staff id, so resolve the
  // name the endpoint promises instead of emitting a nested object no server
  // code ever wrote. INV-TENANCY-001: service-role Prisma bypasses RLS; both
  // the staff row and its public user identity must match the caller's tenant.
  const teachers = teacherIds.length
    ? await prisma.staff.findMany({
        // prisma-scan-allow-unbounded: teacherIds is deduplicated from the already-bounded section result
        where: {
          id: { in: teacherIds },
          tenant_id: tenantId,
          deleted_at: null,
          users: { tenant_id: tenantId },
        },
        select: {
          id: true,
          users: { select: { first_name: true, last_name: true } },
        },
      })
    : [];
  const teacherNames = new Map(
    teachers.map(({ id, users }) => [
      id,
      `${users.first_name} ${users.last_name}`.trim(),
    ]),
  );

  return sections.map((section) => ({
    id: section.id,
    tenant_id: section.tenant_id,
    academic_year_id: section.academic_year_id ?? '',
    form_level: 0,
    stream_name: section.name,
    class_teacher_id: section.class_teacher_id ?? undefined,
    class_teacher_name: section.class_teacher_id
      ? (teacherNames.get(section.class_teacher_id) ?? null)
      : null,
    max_capacity: section.capacity ?? undefined,
    is_active: section.is_active,
    created_at: section.created_at.toISOString(),
  }));
}
