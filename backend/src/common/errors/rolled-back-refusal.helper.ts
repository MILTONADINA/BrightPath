import { ConflictException } from '@nestjs/common';
import { pgSqlState } from '../pg-error.util';
import { beforeAnyWrite } from './no-effect.helper';

/** A write function that answered no row: it refused before it wrote. */
export class RuleRefusal extends ConflictException {}

const NAMED = /SAAS(\.[A-Z_]+)+(: [\w.:-]+)?/;

/**
 * For a write that is one database transaction. A refusal by a database rule
 * (a function that answered no row, or an integrity violation) rolls the whole
 * transaction back, so the request's key is freed and the same request runs
 * once the cause is gone. Every other failure, a lost connection among them,
 * has an outcome nobody knows and keeps the key.
 */
export async function releaseOnRefusal<T>(
  transaction: Promise<T>,
  declared: string,
): Promise<T> {
  try {
    return await transaction;
  } catch (error) {
    if (error instanceof RuleRefusal) throw beforeAnyWrite(error);
    const state = pgSqlState(error);
    const message = (error as Error).message ?? '';
    if (state?.startsWith('23') || /\b23\d{3}\b/.test(message))
      throw beforeAnyWrite(
        new ConflictException(NAMED.exec(message)?.[0] ?? declared),
      );
    throw error;
  }
}
