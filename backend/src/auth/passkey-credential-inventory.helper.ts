import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';

/** INV-TRUTH-004/006: option lists must be complete, never a truncated page. */
export async function loadPasskeyCredentialInventory(
  prisma: Pick<PrismaService, '$transaction'>,
  userId: string,
  tenantId: string | null,
): Promise<Array<{ credential_id: string; transports: string[] }>> {
  if (!userId || tenantId === undefined) {
    throw new ForbiddenException('Passkey credential scope is required');
  }
  return prisma.$transaction(
    (tx) => readCredentialPages(tx, userId, tenantId),
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
}

async function readCredentialPages(
  prisma: Pick<Prisma.TransactionClient, 'webauthn_credentials'>,
  userId: string,
  tenantId: string | null,
): Promise<Array<{ credential_id: string; transports: string[] }>> {
  const credentials: Array<{ credential_id: string; transports: string[] }> =
    [];
  let cursor: string | undefined;
  for (;;) {
    const page = await prisma.webauthn_credentials.findMany({
      where: {
        user_id: userId,
        tenant_id: tenantId,
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      select: { id: true, credential_id: true, transports: true },
      orderBy: { id: 'asc' },
      take: 100,
    });
    assertMaterializationWithinLimit(
      credentials.length,
      page.length,
      'Passkey credential inventory',
    );
    for (const credential of page) {
      credentials.push({
        credential_id: credential.credential_id,
        transports: credential.transports,
      });
    }
    if (page.length < 100) return credentials;
    cursor = page[page.length - 1].id;
  }
}
