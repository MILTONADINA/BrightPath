import { MetadataScanner } from '@nestjs/core';
import {
  handlerBindings,
  isRouteHandler,
  type DiscoveredController,
} from './release-catalogue-binding.helper';
import type { CompiledBinding } from '../common/release-operation-catalogue.helper';

/** Extract from executable decorator metadata, never from catalogue entries.
 * Non-HTTP adapters must independently provide their executable registrations.
 * Preserve collisions so totality verification can reject duplicate bindings.
 */
export function extractReleaseInventory(
  controllers: readonly DiscoveredController[],
  nonHttp: readonly CompiledBinding[],
  artifactMember: string,
): CompiledBinding[] {
  const compiled: CompiledBinding[] = [];
  for (const controller of controllers) {
    for (const handler of controller.handlers) {
      for (const binding of handlerBindings(controller.metatype, handler)) {
        compiled.push({ binding, artifact_member: artifactMember });
      }
    }
  }
  for (const binding of nonHttp) {
    if (/^[A-Z]+ \//.test(binding.binding)) {
      throw new Error('HTTP_REGISTRATION_IN_NON_HTTP_INVENTORY');
    }
    compiled.push({ ...binding });
  }
  return compiled.sort((a, b) => a.binding.localeCompare(b.binding));
}

/** Accept loaded executable classes without constructing services or loading env. */
export function discoverReleaseControllers(
  controllers: readonly { prototype: object }[],
): DiscoveredController[] {
  const scanner = new MetadataScanner();
  return controllers.map((metatype) => ({
    metatype,
    handlers: scanner
      .getAllMethodNames(metatype.prototype)
      .map((name): unknown => Reflect.get(metatype.prototype, name))
      .filter(isRouteHandler),
  }));
}
