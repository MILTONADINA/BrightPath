/**
 * Runs a synchronous in-memory double as a promise. A throw becomes a rejection, the
 * way a database driver reports a constraint violation, so a double needs no
 * `async` keyword without an `await`.
 */
export function later<T>(fn: () => T): Promise<T> {
  return new Promise<T>((resolve) => resolve(fn()));
}
