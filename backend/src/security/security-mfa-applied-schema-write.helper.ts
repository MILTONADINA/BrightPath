import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { atNullableTimestampVersion } from '../common/timestamp-version';

const APPLIED_MFA_SELECT = {
  id: true,
  user_id: true,
  method: true,
  is_enabled: true,
  secret_encrypted: true,
  verified_at: true,
  created_at: true,
  updated_at: true,
} as const;

interface EnrollmentRow {
  id: string;
  user_id: string;
  method: string;
  is_enabled: boolean | null;
  secret_encrypted: string | null;
  verified_at: Date | null;
  created_at: Date | null;
  updated_at: Date | null;
}

async function loadEnrollment(
  prisma: PrismaService,
  userId: string,
  method: string,
): Promise<EnrollmentRow | null> {
  const where = { user_id: userId, method };
  return prisma.user_mfa.findFirst({ where, select: APPLIED_MFA_SELECT });
}

async function rotateEnrollment(
  prisma: PrismaService,
  current: EnrollmentRow,
  secretEncrypted: string,
) {
  const now = new Date();
  const where = {
    id: current.id,
    user_id: current.user_id,
    method: current.method,
    is_enabled: current.is_enabled,
    secret_encrypted: current.secret_encrypted,
    verified_at: atNullableTimestampVersion(current.verified_at),
    updated_at: atNullableTimestampVersion(current.updated_at),
  };
  const appliedData = {
    is_enabled: true,
    secret_encrypted: secretEncrypted,
    verified_at: null,
    updated_at: now,
  };
  const claim = await prisma.user_mfa.updateMany({
    where,
    data: appliedData,
  });
  if (claim.count !== 1) {
    throw new ConflictException(
      'MFA enrollment changed concurrently; restart enrollment',
    );
  }
  return {
    ...current,
    is_enabled: true,
    secret_encrypted: secretEncrypted,
    verified_at: null,
    updated_at: now,
  };
}

/** Create or rotate one factor without requiring the pending version column. */
export async function createOrRotateMfaEnrollment(
  prisma: PrismaService,
  userId: string,
  method: string,
  secretEncrypted: string,
) {
  const current = await loadEnrollment(prisma, userId, method);
  if (current) return rotateEnrollment(prisma, current, secretEncrypted);
  try {
    return await prisma.user_mfa.create({
      data: {
        user_id: userId,
        method,
        is_enabled: true,
        secret_encrypted: secretEncrypted,
      },
      select: APPLIED_MFA_SELECT,
    });
  } catch (error) {
    // Two first-enrolment requests may race on UNIQUE(user_id, method). The
    // loser re-loads and performs the same CAS rotation instead of fabricating
    // a second factor or returning a raw storage error.
    if ((error as { code?: string })?.code !== 'P2002') throw error;
    const winner = await loadEnrollment(prisma, userId, method);
    if (!winner) throw error;
    return rotateEnrollment(prisma, winner, secretEncrypted);
  }
}

/** Disable factors using only columns present in the applied schema. */
export async function disableMfaEnrollments(
  prisma: PrismaService,
  userId: string,
) {
  const where = { user_id: userId };
  const data = {
    is_enabled: false,
    verified_at: null,
    updated_at: new Date(),
  };
  return prisma.user_mfa.updateMany({ where, data });
}
