import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { USER_INVITATIONS_V2_UNAPPLIED_OMIT } from '../common/pending-schema.helper';

interface InvitationWrite {
  tenantId: string;
  invitedByUserId: string;
  organizationId: string | null;
  email: string;
  phone?: string;
  role: string;
  username: string;
  displayName: string;
  tokenHash: string;
  expiresAt: Date;
}

function conflictFor(status: string): ConflictException {
  return new ConflictException(
    status === 'accepted'
      ? 'This email has already accepted an invitation'
      : 'An active invitation already exists for this email',
  );
}

function isUniqueConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * Create a new row, or deliberately reissue a cancelled/expired row that
 * cannot be recreated because the schema uniquely keys tenant+email/username.
 */
export async function persistCustomInvitation(
  prisma: PrismaService,
  input: InvitationWrite,
): Promise<{ id: string }> {
  const existing = await prisma.user_invitations_v2.findFirst({
    where: {
      tenant_id: input.tenantId,
      // Feature 96 FR-009: a revoked row is a terminal tombstone; it neither
      // blocks a new invitation nor is ever revived (partial unique indexes
      // ignore status 'revoked').
      status: { not: 'revoked' },
      OR: [{ email: input.email }, { username: input.username }],
    },
    omit: USER_INVITATIONS_V2_UNAPPLIED_OMIT,
  });

  if (existing) {
    if (existing.email?.toLowerCase() !== input.email) {
      throw new ConflictException('Invitation username is already in use');
    }
    const expiredPending =
      existing.status === 'pending' && existing.expires_at <= new Date();
    const reissuable =
      expiredPending ||
      existing.status === 'expired' ||
      existing.status === 'cancelled';
    if (!reissuable) throw conflictFor(existing.status);

    try {
      // The lock is status + invitation_token, not updated_at: migrations stamp
      // updated_at at microsecond precision, which Prisma cannot round-trip.
      const reissued = await prisma.user_invitations_v2.updateMany({
        where: {
          id: existing.id,
          tenant_id: input.tenantId,
          status: existing.status,
          invitation_token: existing.invitation_token,
        },
        data: {
          invited_by: input.invitedByUserId,
          organization_id: input.organizationId,
          email: input.email,
          phone: input.phone ?? null,
          role: input.role,
          username: input.username,
          display_name: input.displayName,
          invitation_token: input.tokenHash,
          expires_at: input.expiresAt,
          status: 'pending',
          accepted_at: null,
          updated_at: new Date(),
        },
      });
      if (reissued.count !== 1) {
        throw new ConflictException('Invitation changed; reload and retry');
      }
      return { id: existing.id };
    } catch (error) {
      if (isUniqueConflict(error)) {
        throw new ConflictException(
          'Invitation email or username is already in use',
        );
      }
      throw error;
    }
  }

  try {
    return await prisma.user_invitations_v2.create({
      data: {
        email: input.email,
        phone: input.phone ?? null,
        role: input.role,
        tenant_id: input.tenantId,
        organization_id: input.organizationId,
        invited_by: input.invitedByUserId,
        invitation_token: input.tokenHash,
        username: input.username,
        display_name: input.displayName,
        expires_at: input.expiresAt,
        status: 'pending',
      },
      select: { id: true },
    });
  } catch (error) {
    if (isUniqueConflict(error)) {
      throw new ConflictException(
        'Invitation email or username is already in use',
      );
    }
    throw error;
  }
}
