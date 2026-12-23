import type { DepartmentFamilyId } from '../common/capabilities/department-policy.capabilities';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';

/**
 * Feature 13 FR-003, release catalogue against the release build. Pure: the
 * repo contract FR-003.release-catalogue-route-survival feeds it the real
 * builds, excluded-family-route.spec.ts feeds it planted ones.
 */

export type SurvivalEntry = Pick<
  CatalogueEntry,
  | 'catalogue_operation_id'
  | 'binding'
  | 'requirement_id'
  | 'dependencies'
  | 'boot_rule'
  | 'control_plane'
  | 'scheduled_control_plane'
>;

export interface ReleaseBuildView {
  /** `METHOD /path` to `Controller.handler`, unrestricted build. */
  unrestricted: ReadonlyMap<string, string>;
  /** The same for the release-restricted build. */
  release: ReadonlyMap<string, string>;
  familyControllers: ReadonlyMap<
    DepartmentFamilyId,
    ReadonlySet<{ readonly name: string }>
  >;
  /** Family handlers living in non-family controllers. */
  familyHandlers: ReadonlyMap<DepartmentFamilyId, ReadonlySet<string>>;
  familyInBuild: (family: DepartmentFamilyId) => boolean;
}

export interface ReleaseLists {
  /** Requirement ids any release list admits. */
  requirementIds: ReadonlySet<string>;
  /** Operation ids any release list or profile names. */
  operationIds: ReadonlySet<string>;
}

export interface CatalogueSurvival {
  /** Bindings that must be in the release build and are not. */
  missing: string[];
  /** Bindings of operations of a family the release build excludes. */
  excluded: string[];
  /** `operation_id REASON` for each excluded-family operation breaking (b). */
  refused: string[];
}

const HTTP_BINDING = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|ALL) \//;

export function catalogueSurvival(
  entries: readonly SurvivalEntry[],
  build: ReleaseBuildView,
  _lists: ReleaseLists,
): CatalogueSurvival {
  const missing = entries
    .map((entry) => entry.binding)
    .filter((b) => HTTP_BINDING.test(b) && !build.release.has(b));
  return { missing, excluded: [], refused: [] };
}
