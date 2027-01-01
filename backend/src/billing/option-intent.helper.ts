import { ConflictException, HttpException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { isSerializationConflict } from '../common/serialization-conflict.helper';
import type { Scope, Tx } from './options-read.helper';

export type OptionAct =
  'draft' | 'publish' | 'select' | 'propose' | 'confirm' | 'withdraw';

/** One spelling per content: trimmed text, and lists in one order. */
function canonical(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value.trim());
  if (Array.isArray(value)) return `[${value.map(canonical).sort().join(',')}]`;
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  return `{${Object.entries(value)
    .filter(([key, v]) => key !== 'intent_id' && v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([key, v]) => `${JSON.stringify(key)}:${canonical(v)}`)
    .join(',')}}`;
}

/**
 * J081-AC8: the act's own intent, read and written in the writing transaction.
 * The same intent with the same person, school, act and content is answered
 * without a second effect; with anything else it is refused.
 */
export async function once(
  tx: Tx,
  s: Scope,
  act: OptionAct,
  body: { intent_id: string },
  write: () => Promise<{ id: string }>,
): Promise<{ id: string }> {
  const digest = createHash('sha256').update(canonical(body)).digest('hex');
  const [held] = await tx.$queryRaw<
    {
      organization_id: string;
      actor_id: string;
      act: string;
      content_sha256: string;
      record_id: string;
    }[]
  >`select organization_id,actor_id,act,content_sha256,record_id from school_option_intents where tenant_id=${s.tenant}::uuid and intent_id=${body.intent_id}::uuid`;
  if (held) {
    if (
      held.organization_id !== s.school.toLowerCase() ||
      held.actor_id !== s.actor.toLowerCase() ||
      held.act !== act ||
      held.content_sha256 !== digest
    )
      throw new ConflictException('INTENT_REUSED');
    return { id: held.record_id };
  }
  const answer = await write();
  await tx.$executeRaw`insert into school_option_intents(tenant_id,intent_id,organization_id,actor_id,act,content_sha256,record_id) values (${s.tenant}::uuid,${body.intent_id}::uuid,${s.school}::uuid,${s.actor}::uuid,${act},${digest},${answer.id}::uuid)`;
  return answer;
}

function isUniqueViolation(error: unknown) {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (error.code === 'P2002') return true;
  const meta = error.meta as
    { driverAdapterError?: { cause?: { originalCode?: string } } } | undefined;
  return meta?.driverAdapterError?.cause?.originalCode === '23505';
}

/**
 * FR-016: a refusal is thrown inside the one transaction (or before it), and a
 * conflict the database aborted was rolled back whole: nothing was written and
 * the Idempotency-Key is released. Any other error stays unknown.
 */
export function released(error: unknown): never {
  if (error instanceof HttpException) {
    Object.assign(error, { provenNoEffect: true });
    throw error;
  }
  if (isSerializationConflict(error) || isUniqueViolation(error))
    throw Object.assign(new ConflictException('CONCURRENT_CHANGE'), {
      provenNoEffect: true,
    });
  throw error;
}
