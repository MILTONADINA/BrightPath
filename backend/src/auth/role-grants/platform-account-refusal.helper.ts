/**
 * INV-AUTHZ-356 (PROVISIONAL, ledger BM-146): a platform account is given no
 * school, the mirror of INV-AUTHZ-174. It asks the live operator grant read and
 * refuses when that read cannot prove there is none (INV-TRUTH-004), because a
 * join admits on an empty answer.
 */
import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  livePlatformRoleGrantRead,
  type RoleGrantClient,
} from './role-grant.resolver';

export async function assertNotPlatformAccount(
  client: RoleGrantClient,
  principalId: string,
  now: Date = new Date(),
): Promise<void> {
  const held = await livePlatformRoleGrantRead(client, { principalId, now });
  if (held.rows.length === 0 && held.complete) return;
  throw new ForbiddenException({
    statusCode: 403,
    error: 'Forbidden',
    code: ErrorCode.OPERATION_NOT_PERMITTED,
    message: 'This is a platform account. Use a separate account for a school.',
  });
}
