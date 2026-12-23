/**
 * Test support: typed adapters for in-memory client doubles. A unit under
 * test declares its full client parameter (PrismaService or
 * Prisma.TransactionClient), while a double only declares the delegates the
 * unit touches. These adapters hand the literal the parameter type the
 * production signature declares, so the one unavoidable cast lives in a
 * named place instead of repeating at every call site.
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';

/** Type an in-memory double as the full transaction client. */
export function asTx(tx: object): Prisma.TransactionClient {
  return tx as Prisma.TransactionClient;
}

type Method = (...args: never[]) => unknown;

/** A delegate double: each member is a method of the real delegate (or its stored rows). */
type CheckedDelegate<Double, Real> = {
  [Name in keyof Double]: Name extends 'rows'
    ? Double[Name]
    : Name extends keyof Real
      ? Double[Name] extends Method
        ? Double[Name]
        : never
      : never;
};

/** Each member of the double must be a delegate or method of the real client. */
type CheckedDouble<Double> = {
  [Key in keyof Double]: Key extends keyof PrismaService
    ? PrismaService[Key] extends Method
      ? Double[Key] extends Method
        ? Double[Key]
        : never
      : CheckedDelegate<Double[Key], PrismaService[Key]>
    : never;
};

/**
 * A real client whose named delegates are the double's. No cast: the value is a
 * PrismaClient, and the compiler refuses a delegate or method name the client
 * does not have. What the double does not name stays real and cannot connect
 * (port 1), so an unexpected query fails instead of answering.
 */
export function prismaClientDouble<Double extends object>(
  double: Double & CheckedDouble<Double>,
): PrismaService {
  const client = Object.assign(
    new PrismaClient({
      adapter: new PrismaPg({
        connectionString: 'postgresql://unused:unused@127.0.0.1:1/double',
      }),
    }),
    {
      onModuleInit: () => Promise.resolve(),
      onModuleDestroy: () => Promise.resolve(),
    },
  );
  Object.defineProperties(
    client,
    Object.fromEntries(
      Object.entries(double).map(([name, value]) => [
        name,
        { value, configurable: true },
      ]),
    ),
  );
  return client;
}

/**
 * The same double as a transaction client: an interactive transaction has no
 * `$connect`, which code that must run inside one checks for.
 */
export function prismaTxDouble<Double extends object>(
  double: Double & CheckedDouble<Double>,
): Prisma.TransactionClient {
  return new Proxy(prismaClientDouble<Double>(double), {
    has: (target, property) =>
      property !== '$connect' && Reflect.has(target, property),
  });
}

/** The PrismaService adapter already exists for in-memory doubles: one definition only. */
export { asPrisma } from './in-memory-where';
