/**
 * Feature 92 FR-020: what the placement record forms pick from. Attachments and
 * evidence are the acting school's; partners are tenant records (FR-018).
 * Keyset paged by id, at most 100.
 */
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { PlacementActor } from './tvet-placement-record-authority.helper';
import type { TvetPlacementChoiceQueryDto } from './dto/tvet-governed-records.dto';

interface ChoiceRow {
  cursor: string;
  id: string;
  label: string;
  record_version: number | null;
}

function query(actor: PlacementActor, input: TvetPlacementChoiceQueryDto) {
  const { tenantId, schoolId, personId } = actor;
  const after = input.after_id ?? null;
  if (input.kind === 'partner')
    return Prisma.sql`
      SELECT id AS cursor, id::text AS id, company_name AS label,
        NULL::int AS record_version FROM public.industry_partners
      WHERE tenant_id=${tenantId}::uuid AND is_active IS NOT FALSE
        AND (${after}::uuid IS NULL OR id > ${after}::uuid)`;
  if (input.kind === 'attachment')
    // The learner concerned takes no part in their own record.
    return Prisma.sql`
      SELECT a.id AS cursor, a.id::text AS id,
        concat_ws(' ', s.first_name, s.last_name, '-', a.company_name,
          a.start_date::text) AS label,
        COALESCE((SELECT max(v.version_no) FROM public.tvet_placement_record_versions v
          WHERE v.tenant_id=a.tenant_id AND v.organization_id=${schoolId}::uuid
            AND v.attachment_id=a.id), 0)::int AS record_version
      FROM public.industry_attachments a
      JOIN public.students s ON s.tenant_id=a.tenant_id AND s.id=a.student_id
      JOIN public.student_program_enrollments e ON e.tenant_id=a.tenant_id
        AND e.id=a.enrollment_id AND e.student_id=a.student_id
      JOIN public.programs g ON g.tenant_id=a.tenant_id AND g.id=e.program_id
      WHERE a.tenant_id=${tenantId}::uuid AND s.organization_id=${schoolId}::uuid
        AND g.organization_id=${schoolId}::uuid AND s.deleted_at IS NULL
        AND s.profile_id IS DISTINCT FROM ${personId}::uuid
        AND (${after}::uuid IS NULL OR a.id > ${after}::uuid)`;
  const attachment = input.attachment_id;
  return Prisma.sql`
    SELECT * FROM (
      SELECT e.id AS cursor, 'log:' || e.id::text AS id,
        concat_ws(' ', 'Logbook', e.purpose, e.created_at::date::text) AS label,
        NULL::int AS record_version
      FROM public.placement_log_evidence e
      JOIN public.attachment_logbooks l
        ON l.tenant_id=e.tenant_id AND l.id=e.logbook_id
      WHERE e.tenant_id=${tenantId}::uuid AND e.organization_id=${schoolId}::uuid
        AND e.scan_state <> 'rejected' AND l.attachment_id=${attachment}::uuid
      UNION ALL
      SELECT r.id, 'plan:' || r.id::text,
        concat_ws(' ', 'Plan', replace(r.evidence_class, '_', ' '), 'version', r.version::text),
        NULL::int
      FROM public.placement_evidence_records r
      JOIN public.industry_attachments a ON a.tenant_id=r.tenant_id AND a.id=r.subject_id
      JOIN public.students s ON s.tenant_id=a.tenant_id AND s.id=a.student_id
      WHERE r.tenant_id=${tenantId}::uuid AND r.subject_kind='plan'
        AND r.subject_id=${attachment}::uuid AND s.organization_id=${schoolId}::uuid
    ) stored
    WHERE ${after}::uuid IS NULL OR cursor > ${after}::uuid`;
}

export async function listPlacementChoices(
  prisma: PrismaService,
  actor: PlacementActor,
  input: TvetPlacementChoiceQueryDto,
) {
  const limit = input.limit ?? 100;
  const rows = await prisma.$queryRaw<ChoiceRow[]>(
    Prisma.sql`${query(actor, input)} ORDER BY cursor LIMIT ${limit + 1}`,
  );
  const page = rows.slice(0, limit);
  return {
    data: page.map(({ id, label, record_version }) => ({
      id,
      label,
      ...(record_version === null ? {} : { record_version }),
    })),
    next_cursor: rows.length > limit ? page[page.length - 1].cursor : null,
    pagination: 'LIVE_KEYSET' as const,
  };
}

/** Draft time, draft number and whether it is the newest, per listed request. */
export async function placementDraftFacts(
  prisma: PrismaService,
  actor: PlacementActor,
  ids: string[],
) {
  if (!ids.length) return new Map<string, DraftFacts>();
  const rows = await prisma.$queryRaw<Array<DraftFacts & { id: string }>>(
    Prisma.sql`
      SELECT id, drafted_at, version, version = drafts AS newest FROM (
        SELECT id, created_at AS drafted_at,
          (row_number() OVER (PARTITION BY attachment_id ORDER BY created_at, id))::int AS version,
          (count(*) OVER (PARTITION BY attachment_id))::int AS drafts
        FROM public.tvet_producer_submissions
        WHERE tenant_id=${actor.tenantId}::uuid AND organization_id=${actor.schoolId}::uuid
          AND family='placement_records') numbered
      WHERE id = ANY(${ids}::uuid[])`,
  );
  return new Map<string, DraftFacts>(
    rows.map(({ id, ...facts }) => [id, facts]),
  );
}

export interface DraftFacts {
  drafted_at: Date;
  version: number;
  newest: boolean;
}
