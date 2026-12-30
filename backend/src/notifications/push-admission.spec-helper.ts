/** Prototype-backed service double; only explicitly supplied methods are faked. */
export function double<T extends object>(c: { prototype: T }, m: object): T {
  return Object.assign(Object.create(c.prototype) as T, m);
}
