import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  CourseDraftContext,
  DraftRefusal,
} from '../academic/tertiary-registration.helper';
import type { CreateCourseDraftVersionDto } from './dto/tertiary-course-draft.dto';
import { publishedVersion } from './registration-policies/policy-read.helper';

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

export interface CourseDraftWriteResult {
  status: 'applied' | 'replayed';
  course_key: string;
  organization_id: string;
  version: number;
}

export function courseDraftResult(
  row: { course_key: string; organization_id: string; version: number },
  status: 'applied' | 'replayed',
): CourseDraftWriteResult {
  return {
    status,
    course_key: row.course_key,
    organization_id: row.organization_id,
    version: row.version,
  };
}

/**
 * Load-unit kinds are accepted only when named by the school's published
 * registration policy version (versioned config, LB-07): no published version
 * refuses, and a kind the policy does not declare refuses.
 */
export async function assertLoadKindsPublished(
  tx: Prisma.TransactionClient,
  leaf: { tenant_id: string; organization_id: string },
  loadUnits: Record<string, number>,
): Promise<void> {
  const version = await publishedVersion(tx, leaf, 'registration', new Date());
  const policy = await tx.tertiary_registration_policies.findFirst({
    where: { ...leaf, version },
  });
  if (!policy) {
    throw new UnprocessableEntityException({
      code: 'COURSE_LOAD_POLICY_UNCONFIGURED',
      message: 'No published load policy version exists for this school',
    });
  }
  const declared =
    typeof policy.load_limits === 'object' &&
    policy.load_limits !== null &&
    !Array.isArray(policy.load_limits)
      ? Object.keys(policy.load_limits)
      : [];
  const unknown = Object.keys(loadUnits).filter((k) => !declared.includes(k));
  if (unknown.length > 0) {
    throw new UnprocessableEntityException({
      code: 'COURSE_LOAD_KIND_NOT_IN_POLICY',
      message: 'A load kind is not declared by the published load policy',
      kinds: unknown,
    });
  }
}
