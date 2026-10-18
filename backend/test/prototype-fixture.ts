/** A typed prototype-backed collaborator for tests that inject selected methods. */
export function prototypeFixture<T extends object>(
  ctor: { prototype: T },
  members: Partial<T>,
): T {
  const instance = Object.create(ctor.prototype) as T;
  return Object.assign(instance, members);
}
