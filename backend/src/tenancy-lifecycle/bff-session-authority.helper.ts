import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  type AuthoritySnapshot,
  countAuthorityMetric,
  isSnapshotCurrent,
} from './authority-generation.helper';

/** INV-SEC-166: immutable creation snapshot, never the last visitor to a host. */
export async function assertBffSessionAuthorityCurrent(
  db: Pick<PrismaService, '$queryRaw'> | undefined,
  sessionId: string,
  committed: AuthoritySnapshot,
): Promise<void> {
  let rows: Array<{
    authority_tenant_generation: bigint | null;
    authority_principal_generation: bigint | null;
  }>;
  try {
    if (!db) throw new Error('Session authority store unavailable');
    rows = await db.$queryRaw(Prisma.sql`
      SELECT authority_tenant_generation, authority_principal_generation
      FROM public.bff_sessions
      WHERE id = ${sessionId}::uuid
        AND tenant_id = ${committed.tenantId}::uuid
        AND user_id = ${committed.principalId}::uuid
        AND state = 'ACTIVE'
      LIMIT 1
    `);
  } catch {
    countAuthorityMetric('revocation_denied_total', 'generation_unavailable');
    throw new DomainException(
      ErrorCode.AUTHORITY_GENERATION_UNAVAILABLE,
      'Authority could not be verified. Please try again.',
    );
  }
  const row = rows[0];
  if (
    !row ||
    row.authority_tenant_generation === null ||
    row.authority_principal_generation === null ||
    !isSnapshotCurrent(
      {
        ...committed,
        tenantGeneration: row.authority_tenant_generation,
        principalGeneration: row.authority_principal_generation,
      },
      committed,
    )
  ) {
    countAuthorityMetric('revocation_denied_total', 'stale_session_generation');
    throw new DomainException(
      ErrorCode.AUTHORITY_GENERATION_STALE,
      'Authority changed since sign-in. Please sign in again.',
    );
  }
}
