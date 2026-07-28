import { PrismaService } from '../../prisma/prisma.service';
import { CreateClubDto } from '../dto/institution.dto';

export async function createClubIdempotently(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string | null,
  data: CreateClubDto,
) {
  // R92 idempotency: dedup identically-named clubs in the same scope so a
  // double-submit / replay returns the prior row instead of a duplicate.
  const existing = await prisma.student_clubs.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      name: data.name,
    },
  });
  if (existing) return existing;
  return prisma.student_clubs.create({
    data: {
      tenant_id: tenantId,
      // Persist the scope the dedup keys on so a replay matches the prior row.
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
}
