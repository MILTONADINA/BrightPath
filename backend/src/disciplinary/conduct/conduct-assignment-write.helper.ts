import { UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { conflict } from './conduct-assignment-decide.helper';
import { provenNoEffectOnRefusal } from './conduct-live-approver.helper';

/** One writing transaction whose refusals leave the intent key free. */
export async function writeProven<T>(
  prisma: PrismaService,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  try {
    return await provenNoEffectOnRefusal(() => prisma.$transaction(work));
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    )
      conflict();
    if (error instanceof UnprocessableEntityException)
      Object.assign(error, { provenNoEffect: true as const });
    throw error;
  }
}
