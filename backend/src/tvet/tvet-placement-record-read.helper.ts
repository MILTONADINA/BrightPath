import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

/** Feature 92 FR-019: per school and attachment, the latest version effective by
 * now; it is in force until its end. A draft is never in this table. A derived
 * table, so each statement reads only what it declares. */
const inForce = (tenantId: string, at: Date) => Prisma.sql`
  SELECT * FROM (
    SELECT DISTINCT ON (organization_id, attachment_id) tenant_id, organization_id,
      attachment_id, partner_id, withdrawn, effective_until
    FROM public.tvet_placement_record_versions
    WHERE tenant_id=${tenantId}::uuid AND effective_from <= ${at}::timestamptz
    ORDER BY organization_id, attachment_id, version_no DESC) latest
  WHERE effective_until IS NULL OR effective_until > ${at}::timestamptz`;

/** Schools (inside the caller scope; null = tenant wide) with a version in force. */
export async function governedPlacementSchools(
  prisma: PrismaService,
  tenantId: string,
  scope: string[] | null,
  at: Date,
): Promise<string[]> {
  const rows = await prisma.$queryRaw<
    Array<{ organization_id: string }>
  >(Prisma.sql`
    SELECT DISTINCT organization_id FROM (${inForce(tenantId, at)}) r
    WHERE ${scope}::uuid[] IS NULL OR organization_id = ANY(${scope}::uuid[])`);
  return rows.map((row) => row.organization_id);
}

export interface GovernedPlacementFilter {
  status?: string;
  cursor?: { startDate: string; id: string };
  take: number;
}

interface GovernedRow {
  id: string;
  status: string;
  start_date: Date;
  end_date: Date;
  created_at: Date;
  student_id: string;
  first_name: string;
  last_name: string;
  partner_id: string;
  company_name: string;
}

export async function governedPlacementRows(
  prisma: PrismaService,
  tenantId: string,
  schools: string[],
  filter: GovernedPlacementFilter,
  at: Date,
) {
  const status = filter.status ?? null;
  const date = filter.cursor?.startDate.slice(0, 10) ?? null;
  const id = filter.cursor?.id ?? null;
  const rows = await prisma.$queryRaw<
    GovernedRow[]
  >(Prisma.sql`
    SELECT a.id, a.status, a.start_date, a.end_date, a.created_at,
      s.id AS student_id, s.first_name, s.last_name, p.id AS partner_id, p.company_name
    FROM (${inForce(tenantId, at)}) r
    JOIN public.industry_attachments a ON a.tenant_id=r.tenant_id AND a.id=r.attachment_id
    JOIN public.students s ON s.tenant_id=a.tenant_id AND s.id=a.student_id
      AND s.organization_id=r.organization_id
    JOIN public.student_program_enrollments e ON e.tenant_id=a.tenant_id
      AND e.id=a.enrollment_id AND e.student_id=a.student_id
    JOIN public.programs g ON g.tenant_id=a.tenant_id AND g.id=e.program_id
      AND g.organization_id=r.organization_id
    JOIN public.industry_partners p ON p.tenant_id=a.tenant_id AND p.id=r.partner_id
    WHERE NOT r.withdrawn AND r.organization_id = ANY(${schools}::uuid[])
      AND (${status}::text IS NULL OR a.status = ${status}::text)
      AND (${date}::date IS NULL OR a.start_date < ${date}::date
        OR (a.start_date = ${date}::date AND a.id < ${id}::uuid))
    ORDER BY a.start_date DESC, a.id DESC
    LIMIT ${filter.take}`);
  return rows.map((row) => ({
    id: row.id,
    status: row.status,
    start_date: new Date(row.start_date),
    end_date: new Date(row.end_date),
    created_at: new Date(row.created_at),
    students: {
      id: row.student_id,
      first_name: row.first_name,
      last_name: row.last_name,
    },
    industry_partners: { id: row.partner_id, company_name: row.company_name },
  }));
}
