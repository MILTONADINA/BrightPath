import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { createHash } from 'node:crypto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { clinicStudentScopeWhere } from './clinic-visit-organization-scope.helper';

export interface ClinicVisitFilters {
  studentId?: string;
  startDate?: string;
  endDate?: string;
  attendedBy?: string;
  page?: number;
  limit?: number;
}

type ClinicVisitRow = Prisma.clinic_visitsGetPayload<Record<string, never>>;

/**
 * General visit response. Diagnosis, treatment and prescription are never part
 * of it (US-07.1): they are clinical items behind the clinical read capability.
 */
export function clinicVisitResponse(row: ClinicVisitRow) {
  const {
    diagnosis: _diagnosis,
    treatment: _treatment,
    prescription: _prescription,
    ...general
  } = row;
  return {
    ...general,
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
  organizationScope: ActorOrganizationScope = {
    tenantWide: false,
    organizationIds: [],
  },
) {
  const { page = 1, limit = 100 } = filters;
  const where: Prisma.clinic_visitsWhereInput = {
    tenant_id: tenantId,
    deleted_at: null,
    restricted_at: null,
    ...clinicStudentScopeWhere(organizationScope),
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

  // The page rows and their generation marker must describe one database
  // snapshot. Labelling an old row page with a newer count/version would let a
  // client join two generations while every token still appeared equal.
  const [rows, total, newestMutation] = await prisma.$transaction(
    async (tx) =>
      Promise.all([
        tx.clinic_visits.findMany({
          where,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: [
            { visit_date: 'desc' },
            { visit_time: 'desc' },
            { id: 'desc' },
          ],
        }),
        tx.clinic_visits.count({ where }),
        tx.clinic_visits.findFirst({
          where,
          select: { id: true, updated_at: true },
          orderBy: [{ updated_at: 'desc' }, { id: 'desc' }],
        }),
      ]),
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
  const snapshotVersion = createHash('sha256')
    .update(
      `${total}:${newestMutation?.updated_at?.toISOString() ?? ''}:` +
        `${newestMutation?.id ?? ''}`,
    )
    .digest('hex');
  return {
    data: rows.map(clinicVisitResponse),
    meta: {
      total,
      page,
      limit,
      hasMore: page * limit < total,
      snapshotVersion,
    },
  };
}
