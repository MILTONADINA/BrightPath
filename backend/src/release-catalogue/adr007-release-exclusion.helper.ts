import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import {
  handlerBindings,
  type DiscoveredController,
} from './release-catalogue-binding.helper';

/** A build projection only: never replace the complete signed catalogue. */
export function admittedReleaseEntries(
  entries: readonly CatalogueEntry[],
  allowlist: readonly string[] | null,
): readonly CatalogueEntry[] {
  if (allowlist === null) return entries;
  const allowed = new Set(allowlist);
  if (allowed.size !== allowlist.length)
    throw new Error('DUPLICATE_RELEASE_OPERATION');
  for (const id of allowed) {
    if (!entries.some((entry) => entry.catalogue_operation_id === id))
      throw new Error(`UNKNOWN_RELEASE_OPERATION:${id}`);
  }
  return entries.filter((entry) => allowed.has(entry.catalogue_operation_id));
}

/** Exclusion is subtractive only; it never supplies runtime release authority.
 * Call before Nest mounts routes or Swagger scans executable metadata.
 * A profile applies to the entire process and cannot be widened after narrowing.
 */
export function excludeNonAdmittedHandlers(
  controllers: readonly DiscoveredController[],
  entries: readonly CatalogueEntry[],
  allowlist: readonly string[],
): void {
  const admitted = admittedReleaseEntries(entries, allowlist);
  const allowed = new Set(allowlist);
  const byBinding = new Map<string, CatalogueEntry>();
  for (const entry of entries) {
    if (byBinding.has(entry.binding))
      throw new Error(`DUPLICATE_RELEASE_BINDING:${entry.binding}`);
    byBinding.set(entry.binding, entry);
    if (admitted.includes(entry)) {
      for (const dependency of entry.dependencies) {
        if (!allowed.has(dependency))
          throw new Error(`UNRELEASED_CHILD:${dependency}`);
      }
    }
  }
  // Validate the complete plan before mutating any metadata.
  const excluded: object[] = [];
  for (const controller of controllers) {
    for (const handler of controller.handlers) {
      const bindings = handlerBindings(controller.metatype, handler);
      const admission = bindings.map((binding) => {
        const entry = byBinding.get(binding);
        return !!entry && allowed.has(entry.catalogue_operation_id);
      });
      if (admission.some(Boolean) && !admission.every(Boolean)) {
        throw new Error('PARTIALLY_ADMITTED_HTTP_ALIAS');
      }
      if (
        bindings.length &&
        !admission.some(Boolean) &&
        typeof handler === 'function'
      ) {
        excluded.push(handler);
      }
    }
  }
  for (const handler of excluded) {
    Reflect.deleteMetadata(PATH_METADATA, handler);
    Reflect.deleteMetadata(METHOD_METADATA, handler);
  }
}

export function parseReleaseBuildAllowlist(
  value: string | undefined,
): string[] | null {
  if (value === undefined) return null;
  const parsed: unknown = JSON.parse(value);
  if (
    !Array.isArray(parsed) ||
    parsed.some((id: unknown) => typeof id !== 'string' || !id)
  ) {
    throw new Error('INVALID_RELEASE_BUILD_ALLOWLIST');
  }
  return parsed.filter((id: unknown): id is string => typeof id === 'string');
}
