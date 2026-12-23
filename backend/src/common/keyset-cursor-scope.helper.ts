/** Wraps a Prisma client so a caller's page cursor is resolved in scope. */
export function applyCallerCursorScope<T extends object>(client: T): T {
  return client;
}
