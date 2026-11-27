import { PrismaService } from '../../prisma/prisma.service';
import { CreateClubDto } from '../dto/institution.dto';
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';

export async function createClubIdempotently(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string | null,
  data: CreateClubDto,
) {
  return withNaturalKeyLock(
    prisma,
    'student-club',
    [tenantId, organizationId, data.name],
    async (tx) => {
      const existing = await tx.student_clubs.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          name: data.name,
        },
      });
      if (existing) return existing;
      return tx.student_clubs.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          name: data.name,
          category: data.category ?? null,
          description: data.description ?? null,
          patron_id: data.patron_id ?? null,
          meeting_schedule: data.meeting_schedule ?? null,
          meeting_location: data.meeting_location ?? null,
          max_members: data.max_members ?? null,
          requirements: data.requirements ?? null,
        },
      });
    },
  );
}
