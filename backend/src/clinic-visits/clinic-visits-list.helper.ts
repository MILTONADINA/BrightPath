import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface ClinicVisitFilters {
  studentId?: string;
  startDate?: string;
  endDate?: string;
  attendedBy?: string;
  page?: number;
  limit?: number;
}

type ClinicVisitRow = Prisma.clinic_visitsGetPayload<Record<string, never>>;

export function clinicVisitResponse(row: ClinicVisitRow) {
  return {
    ...row,
    visit_date: row.visit_date?.toISOString().slice(0, 10) ?? null,
    visit_time: row.visit_time?.toISOString().slice(11, 19) ?? null,
    temperature: row.temperature == null ? null : Number(row.temperature),
    weight: row.weight == null ? null : Number(row.weight),
    created_at: row.created_at?.toISOString() ?? null,
    updated_at: row.updated_at?.toISOString() ?? null,
  };
}

export async function listClinicVisits(
  prisma: PrismaService,
  tenantId: string,
  filters: ClinicVisitFilters = {},
) {
  const { page = 1, limit = 100 } = filters;
  const where: Prisma.clinic_visitsWhereInput = {
    tenant_id: tenantId,
    deleted_at: null,
  };
  if (filters.studentId) where.student_id = filters.studentId;
  if (filters.attendedBy) where.attended_by = filters.attendedBy;
  if (filters.startDate || filters.endDate) {
    where.visit_date = {
      ...(filters.startDate
        ? { gte: new Date(`${filters.startDate}T00:00:00Z`) }
        : {}),
      ...(filters.endDate
        ? { lte: new Date(`${filters.endDate}T00:00:00Z`) }
        : {}),
    };
  }

  const [rows, total] = await Promise.all([
    prisma.clinic_visits.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: [{ visit_date: 'desc' }, { visit_time: 'desc' }, { id: 'desc' }],
    }),
    prisma.clinic_visits.count({ where }),
  ]);
  return {
    data: rows.map(clinicVisitResponse),
    meta: { total, page, limit, hasMore: page * limit < total },
  };
}
