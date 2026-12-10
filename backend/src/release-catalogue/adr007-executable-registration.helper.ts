import { MetadataScanner } from '@nestjs/core';
import type { CompiledBinding } from '../common/release-operation-catalogue.helper';

export interface ExecutableRegistration {
  kind: 'cron' | 'queue' | 'event' | 'child';
  name: string;
  target: object;
  method: string;
}

/** Resolve registrations against executable objects, not catalogue declarations.
 * Preserve duplicate registrations so the release totality gate rejects them.
 */
export function extractExecutableRegistrations(
  registrations: readonly ExecutableRegistration[],
  artifactMember: string,
): CompiledBinding[] {
  const scanner = new MetadataScanner();
  return registrations.map(({ kind, name, target, method }) => {
    if (!['cron', 'queue', 'event', 'child'].includes(kind) || !name.trim()) {
      throw new Error('INVALID_EXECUTABLE_REGISTRATION');
    }
    if (kind === 'child') {
      if (name !== method || !Object.hasOwn(target, method) ||
          typeof Reflect.get(target, method) !== 'function')
        throw new Error(`MISSING_EXECUTABLE_REGISTRATION:${kind}:${name}:${method}`);
      return { binding: `child:${name}`, artifact_member: artifactMember };
    }
    const prototype: unknown = Object.getPrototypeOf(target);
    if (
      !prototype ||
      typeof prototype !== 'object' ||
      !scanner.getAllMethodNames(prototype).includes(method) ||
      typeof Reflect.get(target, method) !== 'function'
    ) {
      throw new Error(
        `MISSING_EXECUTABLE_REGISTRATION:${kind}:${name}:${method}`,
      );
    }
    return { binding: `${kind}:${name}`, artifact_member: artifactMember };
  });
}
