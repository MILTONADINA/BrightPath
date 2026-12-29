/**
 * INV-AUTHZ-356 (PROVISIONAL, ledger BM-146): a platform account is given no
 * school, the mirror of INV-AUTHZ-174. It asks the live operator grant read and
 * refuses when that read cannot prove there is none (INV-TRUTH-004), because a
 * join admits on an empty answer.
 */
import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  livePlatformRoleGrantRead,
  type RoleGrantClient,
} from './role-grant.resolver';
import { lockPlatformProfile } from './platform-profile-lock.helper';

const refusal = () =>
  new ForbiddenException({
    statusCode: 403,
    error: 'Forbidden',
    code: ErrorCode.OPERATION_NOT_PERMITTED,
    message: 'This is a platform account. Use a separate account for a school.',
  });

export async function assertNotPlatformAccount(
  client: RoleGrantClient,
  principalId: string,
  now: Date = new Date(),
): Promise<void> {
  const held = await livePlatformRoleGrantRead(client, { principalId, now });
  if (held.rows.length === 0 && held.complete) return;
  throw refusal();
}

/**
 * The same refusal inside the transaction that binds the tenant. The caller's
 * profile row is locked first, the lock the platform grant writers take, and
 * the grant read and its time come after it. With no profile row yet, the
 * auth account is locked instead: a profile insert locks that row, so none can
 * appear before this transaction ends. Neither row to lock refuses.
 */
export async function lockAndAssertNotPlatformAccount(
  tx: RoleGrantClient & Pick<Prisma.TransactionClient, '$queryRaw'>,
  principalId: string,
): Promise<void> {
  if (!(await lockPlatformProfile(tx, principalId))) {
    const account = await tx.$queryRaw<{ id: string }[]>(
      Prisma.sql`SELECT id FROM auth.users WHERE id = ${principalId}::uuid FOR UPDATE`,
    );
    if (account.length !== 1) throw refusal();
  }
  await assertNotPlatformAccount(tx, principalId, new Date());
}
