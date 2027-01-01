import { HttpException } from '@nestjs/common';
import { beforeAnyWrite } from '../common/errors/no-effect.helper';

/**
 * For the body of a writing transaction: a refusal thrown inside it rolls the
 * whole transaction back, so it wrote nothing and the intent key is freed. A
 * database error (a lost race, a failed commit) is never marked.
 */
export async function refusalsWriteNothing<T>(
  work: () => Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof HttpException) beforeAnyWrite(error);
    throw error;
  }
}
