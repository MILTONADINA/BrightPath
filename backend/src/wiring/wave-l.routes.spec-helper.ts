import type { Type } from '@nestjs/common';

/** Static reads of Nest metadata: which controllers a module graph declares,
 * and whether a class can reach one of the given providers through injection.
 */
function metadata(key: string, target: object): unknown[] {
  const found: unknown = Reflect.getMetadata(key, target);
  return Array.isArray(found) ? found : [];
}
const field = (value: unknown, name: string): unknown =>
  typeof value === 'object' && value !== null
    ? Reflect.get(value, name)
    : undefined;
const unwrap = (value: unknown): unknown => {
  const forward = field(value, 'forwardRef');
  return typeof forward === 'function'
    ? Reflect.apply(forward, null, [])
    : value;
};

/** Every controller of the module, its imports and their dynamic forms. */
export function controllersOf(
  root: unknown,
  seen = new Set<unknown>(),
): Type<unknown>[] {
  const reference = unwrap(root);
  if (seen.has(reference)) return [];
  seen.add(reference);
  const dynamic = field(reference, 'module');
  const own = dynamic ?? reference;
  if (typeof own !== 'function') return [];
  const declared = (key: string): unknown[] => [
    ...metadata(key, own),
    ...[field(reference, key)].flat().filter(Boolean),
  ];
  return [
    ...declared('controllers').filter(
      (c): c is Type<unknown> => typeof c === 'function',
    ),
    ...declared('imports').flatMap((m) => controllersOf(m, seen)),
  ];
}

/** Constructor and property injections, followed class by class. */
export function reaches(
  target: unknown,
  providers: ReadonlySet<unknown>,
  seen = new Set<unknown>(),
): boolean {
  const reference = unwrap(target);
  if (providers.has(reference)) return true;
  if (typeof reference !== 'function' || seen.has(reference)) return false;
  seen.add(reference);
  const injected = [...metadata('design:paramtypes', reference)];
  for (const entry of metadata('self:paramtypes', reference))
    injected[Number(field(entry, 'index'))] = field(entry, 'param');
  for (const entry of metadata('self:properties_metadata', reference))
    injected.push(field(entry, 'type'));
  return injected.some((next) => reaches(next, providers, seen));
}
