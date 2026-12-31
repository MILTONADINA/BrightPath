import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

/** PrismaService's soft-delete proxy wraps $transaction; spy on the actual client in unit tests. */
export class DeliveryTestPrisma extends PrismaClient {
  constructor() {
    super({
      adapter: new PrismaPg(
        new Pool({ host: '127.0.0.1', port: 1, allowExitOnIdle: true }),
      ),
    });
  }

  onModuleInit(): Promise<void> {
    return Promise.reject(
      new Error('Unit tests must not connect to a database'),
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
