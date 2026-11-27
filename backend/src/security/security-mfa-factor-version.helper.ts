import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { deriveAppliedMfaFactorVersion } from '../auth/user-mfa-version-fallback.helper';
import { atNullableTimestampVersion } from '../common/timestamp-version';
import { decryptStoredMfaSecret } from './security-decrypt-fail-closed.helper';

export interface MfaChallengeFactor {
  id: string;
  version: number;
  secret: string;
  secretEncrypted: string;
  verifiedAt: Date | null;
  updatedAt: Date | null;
}

export interface MfaFactorProof {
  factorId: string;
  factorVersion: number;
  verifiedAt: Date;
}

export async function loadMfaChallengeFactor(
  prisma: PrismaService,
  encryption: EncryptionService,
  userId: string,
): Promise<MfaChallengeFactor | null> {
  const where = { user_id: userId, is_enabled: true };
  const appliedRow = await prisma.user_mfa.findFirst({
    where,
    select: {
      id: true,
      secret_encrypted: true,
      verified_at: true,
      updated_at: true,
    },
  });
  const row = appliedRow
    ? {
        ...appliedRow,
        version: deriveAppliedMfaFactorVersion(
          appliedRow.id,
          appliedRow.secret_encrypted,
          appliedRow.updated_at,
        ),
      }
    : null;
  const stored = row?.secret_encrypted ?? null;
  if (!row || !stored) return null;
  // FR-004: fail closed; stored bytes are returned only inside the flagged,
  // bounded legacy-plaintext migration window.
  const secret = decryptStoredMfaSecret(encryption, stored);
  return {
    id: row.id,
    version: row.version,
    secret,
    secretEncrypted: stored,
    verifiedAt: row.verified_at,
    updatedAt: row.updated_at,
  };
}

export async function markExpectedMfaFactorVerified(
  prisma: PrismaService,
  userId: string,
  expected: MfaChallengeFactor,
): Promise<MfaFactorProof | null> {
  const now = new Date();
  const verifiedAt = expected.verifiedAt ?? now;
  const appliedWhere = {
    id: expected.id,
    user_id: userId,
    is_enabled: true,
    secret_encrypted: expected.secretEncrypted,
    verified_at: atNullableTimestampVersion(expected.verifiedAt),
    updated_at: atNullableTimestampVersion(expected.updatedAt),
  };
  const data = {
    verified_at: verifiedAt,
    last_used_at: now,
    updated_at: now,
  };
  if (
    expected.version !==
    deriveAppliedMfaFactorVersion(
      expected.id,
      expected.secretEncrypted,
      expected.updatedAt,
    )
  )
    return null;
  const claim = await prisma.user_mfa.updateMany({ where: appliedWhere, data });
  if (claim.count !== 1) return null;
  const factorVersion = deriveAppliedMfaFactorVersion(
    expected.id,
    expected.secretEncrypted,
    now,
  );
  return { factorId: expected.id, factorVersion, verifiedAt };
}
