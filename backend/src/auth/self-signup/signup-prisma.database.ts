import type { PrismaService } from '../../prisma/prisma.service';
import type { SignupDatabase, SignupSql } from './signup.contract';

/** Global pre-principal tables only; this adapter grants no business-data access. */
export class SignupPrismaDatabase implements SignupDatabase {
  constructor(private readonly prisma: Pick<PrismaService, '$transaction'>) {}

  transaction<T>(run: (sql: SignupSql) => Promise<T>): Promise<T> {
    return this.prisma.$transaction((tx) =>
      run({ query: (statement) => tx.$queryRaw(statement) }),
    );
  }
}
