import { HttpException } from '@nestjs/common';

/**
 * A leave request or decision refuses either before its first write or inside
 * the one transaction that then rolls back, so a typed refusal proves that the
 * effect did not happen and releases the request key. Use only around a writer
 * with that shape: an unknown error stays unmarked.
 */
export async function refusalWroteNothing<T>(
  work: () => Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof HttpException)
      Object.assign(error, { provenNoEffect: true });
    throw error;
  }
}
