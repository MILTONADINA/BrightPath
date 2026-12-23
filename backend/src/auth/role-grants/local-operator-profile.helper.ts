import type { PrismaClient } from '@prisma/client';

export type LocalOperatorProfileDb = Pick<
  PrismaClient,
  'profiles' | 'auth_users'
>;

/**
 * features/feature-21 OP-3. The profile read writes nothing, so an operator made
 * by hand at the local provider has no row. The local first-operator ceremony
 * writes it: tenant-less, for a live provider subject only. Returns false when
 * there is no such subject, and then nothing is written.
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
  await db.profiles.createMany({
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
  return true;
}
