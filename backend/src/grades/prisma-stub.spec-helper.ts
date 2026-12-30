import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';

/**
 * A PrismaService test double, typed through Nest's `useValue` provider so
 * helpers that take `Pick<PrismaService, ...>` accept it without a cast. Only
 * the delegates a test stubs are present; the stub is returned as-is.
 */
export async function prismaStub(stub: object): Promise<PrismaService> {
  const moduleRef = await Test.createTestingModule({
    providers: [{ provide: PrismaService, useValue: stub }],
  }).compile();
  return moduleRef.get(PrismaService);
}
