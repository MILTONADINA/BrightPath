import type { PrismaClient } from '@prisma/client';
import { namesOperatorGrant } from './platform-grant-ending.helper';

export type LocalOperatorProfileDb = Pick<
  PrismaClient,
  '$transaction' | 'auth_users'
>;

export class LocalOperatorProfileRefused extends Error {
  constructor() {
    super('refused: an operator grant already names this account');
    this.name = 'LocalOperatorProfileRefused';
  }
}

/**
 * features/feature-21 OP-3. The profile read writes nothing, so an operator made
 * by hand at the local provider has no row. The local first-operator ceremony
 * writes it: tenant-less, for a live provider subject only. Returns false when
 * there is no such subject, and then nothing is written.
 *
 * INV-AUTHZ-355: a tenant-less row would bring an older grant alive, so an
 * account an operator grant names is refused. The ceremony issues its own grant
 * only after this write, so it never meets the refusal on its normal path.
 */
export async function writeLocalOperatorProfile(
  db: LocalOperatorProfileDb,
  principalId: string,
): Promise<boolean> {
  const subject = await db.auth_users.findUnique({
    where: { id: principalId },
    select: { email: true, deleted_at: true },
  });
  if (!subject || subject.deleted_at) return false;
  await db.$transaction(async (tx) => {
    if (await namesOperatorGrant(tx, principalId))
      throw new LocalOperatorProfileRefused();
    await tx.profiles.createMany({
      data: [
        {
          id: principalId,
          email: subject.email,
          full_name: '',
          status: 'active',
          onboarding_complete: false,
        },
      ],
      skipDuplicates: true,
    });
  });
  return true;
}
