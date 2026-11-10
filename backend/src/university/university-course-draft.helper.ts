import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type {
  CourseDraftContext,
  DraftRefusal,
} from '../academic/tertiary-registration.helper';
import type { CreateCourseDraftVersionDto } from './dto/tertiary-course-draft.dto';

export interface CourseVersionRow {
  course_key: string;
  organization_id: string;
  version: number;
  prerequisites: string[];
  corequisites: string[];
  equivalencies: string[];
}

/** Maps each pure-validator refusal to its coded HTTP error. */
export const COURSE_DRAFT_REFUSALS: Record<
  DraftRefusal,
  () => ConflictException | UnprocessableEntityException
> = {
  stale_base: () =>
    new ConflictException({
      code: 'STALE_COURSE_BASE',
      message: 'The course changed since it was read',
    }),
  duplicate_identity: () =>
    new ConflictException({
      code: 'COURSE_IDENTITY_DUPLICATE',
      message: 'A course with this key already exists in the school',
    }),
  prerequisite_cycle: () =>
    new UnprocessableEntityException({
      code: 'COURSE_PREREQUISITE_CYCLE',
      message: 'The prerequisite references form a cycle',
    }),
  unknown_reference: () =>
    new UnprocessableEntityException({
      code: 'COURSE_REFERENCE_UNKNOWN',
      message: 'A referenced course does not exist in this tenant',
    }),
  cross_leaf_reference: () =>
    new UnprocessableEntityException({
      code: 'COURSE_REFERENCE_CROSS_LEAF',
      message: 'A referenced course belongs to another school',
    }),
};

export function loadUnitsComplete(units: Record<string, number>): boolean {
  const entries = Object.entries(units);
  return (
    entries.length > 0 &&
    entries.every(
      ([kind, value]) =>
        kind.trim() !== '' && Number.isInteger(value) && value >= 0,
    )
  );
}

export function latestByKey(
  rows: CourseVersionRow[],
): Map<string, CourseVersionRow> {
  const latest = new Map<string, CourseVersionRow>();
  for (const row of rows) {
    const current = latest.get(row.course_key);
    if (!current || row.version > current.version) {
      latest.set(row.course_key, row);
    }
  }
  return latest;
}

export function courseDraftContext(
  dto: CreateCourseDraftVersionDto,
  latest: Map<string, CourseVersionRow>,
  elsewhere: Array<{ course_key: string; organization_id: string }>,
): CourseDraftContext {
  const known = new Map<string, { leafId: string }>();
  for (const row of elsewhere) {
    known.set(row.course_key, { leafId: row.organization_id });
  }
  const prerequisiteGraph = new Map<string, string[]>();
  for (const [key, row] of latest) {
    known.set(key, { leafId: dto.organization_id });
    prerequisiteGraph.set(key, row.prerequisites);
  }
  // The validator checks the base first: a create (base 0) over an existing key
  // reports stale_base. Keys are identified within the leaf, so no other
  // namespace identity exists to conflict with.
  const existingCodes = new Set(dto.base_version === 0 ? latest.keys() : []);
  return {
    leafId: dto.organization_id,
    known,
    prerequisiteGraph,
    existingCodes,
    baseVersion: dto.base_version,
    latestVersion: latest.get(dto.course_key)?.version ?? 0,
  };
}
