/**
 * Feature 13 FR-003 (b): which catalogued operations may have no route because
 * the release build excludes their department family. The startup check and
 * the repo contract FR-003.release-catalogue-route-survival both decide here.
 */
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { LIST_A_OPERATION_IDS } from '../auth/role-grants/first-school-role.catalogue';
import type { DepartmentFamilyId } from '../common/capabilities/department-policy.capabilities';
import {
  declaredFamilyControllers,
  declaredFamilyHandlers,
  FAMILY_WITHHELD_ROUTE_METADATA,
  familyInBuild,
} from '../common/department-family-release.helper';
import type {
  CatalogueEntry,
  CompiledBinding,
} from '../common/release-operation-catalogue.helper';
import { IDENTITY_REQUIREMENT_IDS } from '../identity/identity-requirement-gate';
import { ACTIVE_RELEASE_PROFILE } from '../subscriptions/release/release-operation-catalogue';
import { discoverReleaseControllers } from './adr007-release-inventory.helper';
import {
  handlerBindings,
  type DiscoveredController,
} from './release-catalogue-binding.helper';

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

export interface FamilyRegistry {
  familyControllers: ReadonlyMap<
    DepartmentFamilyId,
    ReadonlySet<{ readonly name: string }>
  >;
  /** Family handlers living in non-family controllers. */
  familyHandlers: ReadonlyMap<DepartmentFamilyId, ReadonlySet<string>>;
}

export interface ReleaseBuildView extends FamilyRegistry {
  /** `METHOD /path` to `Controller.handler`, at least every family route. */
  unrestricted: ReadonlyMap<string, string>;
  /** The bindings the release-restricted build routes. */
  release: { has(binding: string): boolean };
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
  /** Excluded bindings all of whose operations meet (b): may have no route. */
  exempt: string[];
}

const HTTP_BINDING = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|ALL) \//;

/** Every release list and profile this repository's code holds. */
export function releaseLists(): ReleaseLists {
  return {
    requirementIds: new Set<string>([
      // Hosted and practice release roots.
      ...LIST_A_OPERATION_IDS,
      'BP-RELEASE-TCB-001',
      // Signed staging manifest (its finance rows are a part of list A).
      ...IDENTITY_REQUIREMENT_IDS,
    ]),
    operationIds: new Set(ACTIVE_RELEASE_PROFILE.enabled_operation_ids),
  };
}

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
export function reachableIds(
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
 * Anything but plain manifest admission is not disabled: a boot route, another
 * boot rule, or a channel of its own. A new boot rule counts as enabled.
 */
function isEnabled(entry: SurvivalEntry): boolean {
  return (
    entry.control_plane !== undefined ||
    entry.scheduled_control_plane !== undefined ||
    entry.boot_route_kind !== undefined ||
    (entry.boot_rule !== undefined && entry.boot_rule !== 'MANIFEST_ADMITTED')
  );
}

export function catalogueSurvival(
  entries: readonly SurvivalEntry[],
  build: ReleaseBuildView,
  lists: ReleaseLists,
): CatalogueSurvival {
  const { controllers, handlers } = excludedOwners(build);
  const reachable = reachableIds(entries, lists);
  // An operation is one catalogue_operation_id across every entry and alias.
  const enabled = new Set(
    entries.filter(isEnabled).map((e) => e.catalogue_operation_id),
  );
  const routed = new Set(
    entries
      .filter((e) => build.release.has(e.binding))
      .map((e) => e.catalogue_operation_id),
  );
  const missing: string[] = [];
  const excluded: string[] = [];
  const refused: string[] = [];
  const blocked = new Set<string>();
  for (const entry of entries) {
    const { binding, catalogue_operation_id: id } = entry;
    if (!HTTP_BINDING.test(binding)) continue;
    // Family membership comes from the compiled owner, never from a path.
    const owner = build.unrestricted.get(binding);
    if (
      owner === undefined ||
      !(controllers.has(owner.split('.')[0]) || handlers.has(owner))
    ) {
      if (!build.release.has(binding)) missing.push(binding);
      continue;
    }
    excluded.push(binding);
    const reasons: string[] = [];
    if (enabled.has(id)) reasons.push('EXCLUDED_FAMILY_ENABLED');
    if (routed.has(id)) reasons.push('EXCLUDED_FAMILY_ROUTED');
    if (lists.requirementIds.has(entry.requirement_id))
      reasons.push('EXCLUDED_FAMILY_ADMISSIBLE');
    else if (reachable.has(id)) reasons.push('EXCLUDED_FAMILY_LISTED');
    for (const reason of reasons) refused.push(`${id} ${reason}`);
    if (reasons.length > 0) blocked.add(binding);
  }
  const exempt = excluded.filter((binding) => !blocked.has(binding));
  return { missing, excluded, refused, exempt };
}

type NamedController = { readonly name: string };
const isClass = (
  controller: NamedController,
): controller is NamedController & { prototype: object } =>
  'prototype' in controller;

/**
 * A copy of a legacy family handler carrying the route FamilyRouteInBuild
 * withheld from it, so its binding is composed as for a mounted handler.
 */
function withheldHandler(prototype: object, method: string) {
  const handler: unknown = Reflect.get(prototype, method);
  if (typeof handler !== 'function') return undefined;
  const kept = Reflect.getMetadata(FAMILY_WITHHELD_ROUTE_METADATA, handler) as
    { path: unknown; method: unknown } | undefined;
  if (!kept) return undefined;
  const copy = handler.bind(null) as object;
  Reflect.defineMetadata(METHOD_METADATA, kept.method, copy);
  Reflect.defineMetadata(PATH_METADATA, kept.path, copy);
  return copy;
}

/**
 * `METHOD /path` to `Controller.handler` for every family route this process
 * compiled, mounted or not: the declared family controllers, and the legacy
 * family handlers of the registered controllers whose route was withheld.
 */
export function familyRouteOwners(
  registry: FamilyRegistry,
  registered: readonly DiscoveredController[],
): Map<string, string> {
  const owners = new Map<string, string>();
  const add = (controller: unknown, handler: unknown, owner: string) => {
    for (const binding of handlerBindings(controller, handler))
      owners.set(binding, owner);
  };
  for (const declared of registry.familyControllers.values())
    for (const controller of [...declared].filter(isClass))
      for (const { handlers } of discoverReleaseControllers([controller]))
        for (const handler of handlers)
          add(controller, handler, `${controller.name}.handler`);
  const legacy = [...registry.familyHandlers.values()].flatMap((set) => [
    ...set,
  ]);
  for (const { metatype } of registered) {
    if (typeof metatype !== 'function') continue;
    for (const owner of legacy) {
      const [name, method] = owner.split('.');
      if (metatype.name !== name) continue;
      // A handler with no withheld route composes no binding.
      add(
        metatype,
        withheldHandler(Reflect.get(metatype, 'prototype') as object, method),
        owner,
      );
    }
  }
  return owners;
}

/**
 * FR-003 at startup: the unrouted bindings a release-restricted runtime with no
 * build allow-list may accept. Only excluded-family operations meeting every
 * condition of (b); the caller still refuses every other unrouted entry, and
 * `refused` says which operation broke which condition.
 */
export function startupExemption(
  entries: readonly CatalogueEntry[],
  compiled: readonly CompiledBinding[],
  registered: readonly DiscoveredController[],
  environment: Readonly<Record<string, string | undefined>>,
): { unrouted: string[]; refused: string[] } {
  const registry: FamilyRegistry = {
    familyControllers: declaredFamilyControllers(),
    familyHandlers: declaredFamilyHandlers(),
  };
  const release = new Set(compiled.map((c) => c.binding));
  const view: ReleaseBuildView = {
    ...registry,
    unrestricted: familyRouteOwners(registry, registered),
    release,
    familyInBuild: (family) => familyInBuild(family, environment),
  };
  const { exempt, refused } = catalogueSurvival(entries, view, releaseLists());
  return {
    unrouted: exempt.filter((binding) => !release.has(binding)),
    refused: [...new Set(refused)],
  };
}
