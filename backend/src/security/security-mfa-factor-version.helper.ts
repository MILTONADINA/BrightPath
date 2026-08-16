import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';

export interface MfaChallengeFactor {
  id: string;
  version: number;
  secret: string;
  secretEncrypted: string;
  verifiedAt: Date | null;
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
  const row = await prisma.user_mfa.findFirst({
    where: { user_id: userId, is_enabled: true },
    select: {
      id: true,
      version: true,
      secret_encrypted: true,
      verified_at: true,
    },
  });
  const stored = row?.secret_encrypted ?? null;
  if (!row || !stored) return null;
  let secret = stored;
  try {
    secret = encryption.decrypt(stored);
  } catch {
    // Legacy plaintext written before AES-256-GCM migration.
  }
  return {
    id: row.id,
    version: row.version,
    secret,
    secretEncrypted: stored,
    verifiedAt: row.verified_at,
  };
}

export async function markExpectedMfaFactorVerified(
  prisma: PrismaService,
  userId: string,
  expected: MfaChallengeFactor,
): Promise<MfaFactorProof | null> {
  const now = new Date();
  const verifiedAt = expected.verifiedAt ?? now;
  const claim = await prisma.user_mfa.updateMany({
    where: {
      id: expected.id,
      user_id: userId,
      is_enabled: true,
      version: expected.version,
      secret_encrypted: expected.secretEncrypted,
      verified_at: expected.verifiedAt,
    },
    data: {
      verified_at: verifiedAt,
      last_used_at: now,
      updated_at: now,
    },
  });
  return claim.count === 1
    ? {
        factorId: expected.id,
        factorVersion: expected.version,
        verifiedAt,
      }
    : null;
}
