/**
 * Clamp a client-supplied limit to [1, 100] with a default, to bound the
 * Prisma `take` on security read endpoints. Shared by the security controllers.
 */
export const clamp = (limit: number | undefined, d: number): number =>
  Math.min(Math.max(1, Number(limit) || d), 100);
