import type { DepartmentFamilyId } from '../common/capabilities/department-policy.capabilities';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { MANIFEST_INDEPENDENT_BOOT_RULES } from '../release-catalogue/release-catalogue-gate.helper';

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
  | 'boot_route_kind'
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

/** Controller names and `Controller.handler` owners of the excluded families. */
function excludedOwners(build: ReleaseBuildView) {
  const controllers = new Set<string>();
  for (const [family, declared] of build.familyControllers)
    if (!build.familyInBuild(family))
      for (const controller of declared) controllers.add(controller.name);
  const handlers = new Set<string>();
  for (const [family, declared] of build.familyHandlers)
    if (!build.familyInBuild(family))
      for (const handler of declared) handlers.add(handler);
  return { controllers, handlers };
}

/**
 * Every operation id a release can reach: the named ones, those an admitted
 * requirement id selects, and whatever either depends on, at any depth.
 */
function reachableIds(
  entries: readonly SurvivalEntry[],
  lists: ReleaseLists,
): ReadonlySet<string> {
  const reached = new Set(lists.operationIds);
  for (const entry of entries)
    if (lists.requirementIds.has(entry.requirement_id))
      reached.add(entry.catalogue_operation_id);
  // A Set iterates what is added while iterating: this closes the graph.
  for (const id of reached)
    for (const entry of entries)
      if (entry.catalogue_operation_id === id)
        for (const dependency of entry.dependencies) reached.add(dependency);
  return reached;
}

/**
 * Served in a restricted runtime without a signed manifest naming it, or
 * through a channel of its own: not disabled.
 */
function isEnabled(entry: SurvivalEntry): boolean {
  return (
    entry.control_plane !== undefined ||
    entry.scheduled_control_plane !== undefined ||
    (entry.boot_rule !== undefined &&
      MANIFEST_INDEPENDENT_BOOT_RULES.has(entry.boot_rule))
  );
}

export function catalogueSurvival(
  entries: readonly SurvivalEntry[],
  build: ReleaseBuildView,
  lists: ReleaseLists,
): CatalogueSurvival {
  const { controllers, handlers } = excludedOwners(build);
  const reachable = reachableIds(entries, lists);
  const result: CatalogueSurvival = { missing: [], excluded: [], refused: [] };
  for (const entry of entries) {
    const { binding, catalogue_operation_id: id } = entry;
    if (!HTTP_BINDING.test(binding)) continue;
    // Family membership comes from the compiled owner, never from a path.
    const owner = build.unrestricted.get(binding);
    const excluded =
      owner !== undefined &&
      (controllers.has(owner.split('.')[0]) || handlers.has(owner));
    if (!excluded) {
      if (!build.release.has(binding)) result.missing.push(binding);
      continue;
    }
    result.excluded.push(binding);
    if (isEnabled(entry)) result.refused.push(`${id} EXCLUDED_FAMILY_ENABLED`);
    if (lists.requirementIds.has(entry.requirement_id))
      result.refused.push(`${id} EXCLUDED_FAMILY_ADMISSIBLE`);
    else if (reachable.has(id))
      result.refused.push(`${id} EXCLUDED_FAMILY_LISTED`);
  }
  return result;
}
