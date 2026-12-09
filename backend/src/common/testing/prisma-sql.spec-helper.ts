import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

/** A real client surface with only SQL execution replaced; never connects. */
export function prismaSqlDouble(
  query: (sql: Prisma.Sql) => unknown = () => [],
  execute: (sql: Prisma.Sql) => number = () => 0,
): PrismaService {
  const prisma = new PrismaService();
  const statement = (sql: TemplateStringsArray | Prisma.Sql): Prisma.Sql => {
    if (!('values' in sql) || !('sql' in sql)) {
      throw new Error('This double expects a Prisma.sql statement');
    }
    return sql;
  };
  jest
    .spyOn(prisma, '$queryRaw')
    .mockImplementation((sql) => prismaPromise(() => query(statement(sql))));
  jest
    .spyOn(prisma, '$executeRaw')
    .mockImplementation((sql) => prismaPromise(() => execute(statement(sql))));
  return prisma;
}
/** Keep the mock handle separate from PrismaService's transaction proxy. */
export function mockPrismaTransaction(
  prisma: PrismaService,
  run: (
    ...args: Parameters<PrismaService['$transaction']>
  ) => ReturnType<PrismaService['$transaction']>,
): jest.MockedFunction<PrismaService['$transaction']> {
  const transaction: jest.MockedFunction<PrismaService['$transaction']> =
    jest.fn();
  transaction.mockImplementation(run);
  prisma.$transaction = transaction;
  return transaction;
}
/** A typed Prisma thenable for implementations that compute a result per call. */
class TestPrismaPromise<T> extends Promise<T> {
  get [Symbol.toStringTag](): 'PrismaPromise' {
    return 'PrismaPromise';
  }
}

export function prismaPromise<T>(
  run: () => T | PromiseLike<T>,
): Prisma.PrismaPromise<T> {
  return new TestPrismaPromise<T>((resolve, reject) => {
    try {
      resolve(run());
    } catch (error) {
      reject(error);
    }
  });
}
