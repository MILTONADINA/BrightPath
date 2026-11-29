import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import type { DepartmentFamilyId } from './capabilities/department-policy.capabilities';
import {
  DEPARTMENT_FAMILY_CATALOGUE_INPUT,
  validateFamilyCatalogue,
  type FamilyOperationEntry,
} from './graph-department-policy-policy-helper';
import { isReleaseRestrictedRuntime } from './guards/release-admission.guard';

/**
 * Feature 13 FR-003 (BP-BLUEPRINT-0160-001, LB-06-F15): "A department-family
 * operation id that is absent from the active release profile MUST be absent
 * from the router, OpenAPI and navigation". The API table adds: "There is no
 * route for any family operation until its `catalogue_operation_id` is
 * admitted; calling a family path returns `404` (route absent in the
 * artifact)".
 *
 * The version-controlled catalogue input (`DEPARTMENT_FAMILY_CATALOGUE_INPUT`)
 * is the release state of every family: FIRST_SCHOOL_PORTAL_V1 enables no
 * family, so every entry is `NOT_LISTED`. In a release-restricted runtime a
 * family module therefore registers none of its controllers (no route, no
 * OpenAPI path, router 404), and a family handler that lives in a non-family
 * controller is stripped of its route metadata. Development and test runtimes
 * keep them so the family behaviour stays verifiable; the per-family guards
 * and the global ReleaseAdmissionGuard still deny there and in any runtime a
 * compiled-in handler reaches.
 *
 * Admission is coarse on purpose: a family is in the build only while the
 * catalogue admits at least one of its operations with a complete mapping. An
 * invalid catalogue admits nothing. This is data under version control, never
 * an environment switch.
 */

type RuntimeEnvironment = Readonly<Record<string, string | undefined>>;

export interface NamedClass {
  readonly name: string;
}

const declaredControllers = new Map<DepartmentFamilyId, Set<NamedClass>>();
const declaredHandlers = new Map<DepartmentFamilyId, Set<string>>();

function record<T>(
  registry: Map<DepartmentFamilyId, Set<T>>,
  family: DepartmentFamilyId,
  entries: readonly T[],
): void {
  const set = registry.get(family) ?? new Set<T>();
  for (const entry of entries) set.add(entry);
  registry.set(family, set);
}

/** True only when the catalogue admits an operation of `family`. */
export function familyAdmittedInCatalogue(
  family: DepartmentFamilyId,
  catalogue: readonly FamilyOperationEntry[] = DEPARTMENT_FAMILY_CATALOGUE_INPUT,
): boolean {
  if (validateFamilyCatalogue(catalogue).length > 0) return false;
  return catalogue.some(
    (entry) => entry.family === family && entry.state === 'ADMITTED',
  );
}

/** Whether `family` is part of this runtime's build. */
export function familyInBuild(
  family: DepartmentFamilyId,
  environment: RuntimeEnvironment = process.env,
  catalogue: readonly FamilyOperationEntry[] = DEPARTMENT_FAMILY_CATALOGUE_INPUT,
): boolean {
  if (!isReleaseRestrictedRuntime(environment)) return true;
  return familyAdmittedInCatalogue(family, catalogue);
}

/**
 * The controllers a family module registers: all of them in development and
 * test, none in a release-restricted runtime unless the family is admitted.
 * Every declaration is recorded, whatever the runtime, so a test can prove
 * that each declared family controller is absent from the release artifact.
 */
export function familyControllersInBuild<T extends NamedClass>(
  family: DepartmentFamilyId,
  controllers: readonly T[],
  environment: RuntimeEnvironment = process.env,
  catalogue: readonly FamilyOperationEntry[] = DEPARTMENT_FAMILY_CATALOGUE_INPUT,
): T[] {
  record<NamedClass>(declaredControllers, family, controllers);
  return familyInBuild(family, environment, catalogue) ? [...controllers] : [];
}

/**
 * Where a stripped legacy family handler keeps its withheld route binding.
 * No router or OpenAPI explorer reads this key; the production build's
 * catalogue check (backend/scripts/verify-build-catalogue.js) does, so a
 * catalogued legacy door outside the build is recorded as withheld by the
 * runtime, not reported as an orphan with no compiled handler.
 */
export const FAMILY_WITHHELD_ROUTE_METADATA =
  'brightpath:family-withheld-route';

/**
 * A family handler inside a non-family controller (a legacy door). Place it
 * ABOVE the route decorator: decorators apply bottom-up, so it then runs last
 * and, outside the build, removes the route path and method, which keeps the
 * handler out of the router and the OpenAPI document. The removed binding is
 * kept under FAMILY_WITHHELD_ROUTE_METADATA for the build catalogue check.
 */
export function FamilyRouteInBuild(
  family: DepartmentFamilyId,
  environment: RuntimeEnvironment = process.env,
  catalogue: readonly FamilyOperationEntry[] = DEPARTMENT_FAMILY_CATALOGUE_INPUT,
): MethodDecorator {
  return (target, propertyKey, descriptor) => {
    const owner = (target as { constructor: NamedClass }).constructor.name;
    record(declaredHandlers, family, [`${owner}.${String(propertyKey)}`]);
    if (familyInBuild(family, environment, catalogue)) return;
    const handler: unknown = descriptor.value;
    if (typeof handler !== 'function') return;
    Reflect.defineMetadata(
      FAMILY_WITHHELD_ROUTE_METADATA,
      {
        path: Reflect.getMetadata(PATH_METADATA, handler) as unknown,
        method: Reflect.getMetadata(METHOD_METADATA, handler) as unknown,
      },
      handler,
    );
    Reflect.deleteMetadata(PATH_METADATA, handler);
    Reflect.deleteMetadata(METHOD_METADATA, handler);
  };
}

/** Every family controller class declared so far, by family. */
export function declaredFamilyControllers(): ReadonlyMap<
  DepartmentFamilyId,
  ReadonlySet<NamedClass>
> {
  return declaredControllers;
}

/** Every family handler declared in a non-family controller, by family. */
export function declaredFamilyHandlers(): ReadonlyMap<
  DepartmentFamilyId,
  ReadonlySet<string>
> {
  return declaredHandlers;
}
