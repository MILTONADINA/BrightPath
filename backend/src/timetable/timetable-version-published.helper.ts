import { Prisma } from '@prisma/client';
import type { TimetableVersionPublishedViewDto } from './dto/timetable-version.dto';

export const PUBLISHED_SELECT = {
  id: true,
  version_no: true,
  state: true,
  period_id: true,
  school_timezone: true,
  policy_versions: true,
  source_draft_id: true,
  supersedes: true,
  validated_at: true,
  validated_by: true,
  published_at: true,
  published_by: true,
} as const;

export type TimetablePublishedRow = Prisma.timetable_versionsGetPayload<{
  select: typeof PUBLISHED_SELECT;
}>;

/** A published version with its provenance (draft id, validator, publisher, time, sources). */
export function toPublishedView(
  row: TimetablePublishedRow,
): TimetableVersionPublishedViewDto {
  return {
    id: row.id,
    version_no: row.version_no ?? 0,
    state: row.state,
    period_id: row.period_id,
    school_timezone: row.school_timezone,
    provenance: {
      draft_version_id: row.source_draft_id,
      validated_by: row.validated_by,
      validated_at: row.validated_at?.toISOString() ?? null,
      published_by: row.published_by,
      published_at: row.published_at?.toISOString() ?? null,
      supersedes: row.supersedes,
      source_versions: row.policy_versions,
    },
  };
}
