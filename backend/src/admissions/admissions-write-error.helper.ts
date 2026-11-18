import { Prisma } from '@prisma/client';

/** True when the database refused a row on a unique constraint (P2002). */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
