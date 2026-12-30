import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { exactInsensitive } from '../common/exact-identifier.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ImportGuardianLinkDto } from './dto/import-guardian-link.dto';

type Tx = Prisma.TransactionClient;
type LockedStudent = { id: string; organization_id: string };
type Identity = {
  userId: string;
  guardianId: string | null;
  fresh: boolean;
};

/**
 * LB-08-MATRIX-QUESTIONS (DECIDED-PENDING-EVIDENCE) and FR-018: no consent or
 * authority is inferred. Emergency-contact and pickup are written true only
 * when the import row states them explicitly as boolean true; anything else
 * (absent, null, a string such as "yes") writes false. The column defaults are
 * not changed here, and an existing link's flags are never widened on update.
 */
export function explicitLinkFlags(row: unknown): {
  is_emergency_contact: boolean;
  can_pickup: boolean;
} {
  const flags = (row ?? {}) as {
    is_emergency_contact?: unknown;
    can_pickup?: unknown;
  };
  return {
    is_emergency_contact: flags.is_emergency_contact === true,
    can_pickup: flags.can_pickup === true,
  };
}

async function resolveIdentity(
  tx: Tx,
  tenantId: string,
  email: string,
): Promise<Identity | null> {
  const guardians = await tx.guardians.findMany({
    where: {
      tenant_id: tenantId,
      email: exactInsensitive(email),
    },
    select: { id: true, user_id: true },
    take: 2,
  });
  const profiles = await tx.profiles.findMany({
    where: {
      tenant_id: tenantId,
      email: exactInsensitive(email),
      archived_at: null,
    },
    select: { id: true },
    take: 2,
  });
  if (guardians.length > 1 || profiles.length > 1) {
    throw new ConflictException('Guardian identity is ambiguous');
  }
  const guardian = guardians[0];
  const profileId = profiles[0]?.id ?? null;
  if (guardian?.user_id && profileId && guardian.user_id !== profileId) {
    throw new ConflictException('Guardian identity is inconsistent');
  }
  const userId = guardian?.user_id ?? profileId;
  if (!userId) return null;
  const publicUser = await tx.public_users.findFirst({
    where: {
      id: userId,
      tenant_id: tenantId,
      deleted_at: null,
      email: exactInsensitive(email),
    },
    select: { id: true },
  });
  if (!publicUser || !profileId) {
    throw new ConflictException('Guardian identity is incomplete');
  }
  return { userId, guardianId: guardian?.id ?? null, fresh: false };
}

async function provisionIdentity(
  tx: Tx,
  dto: ImportGuardianLinkDto,
  tenantId: string,
  email: string,
  organizationId: string,
  onFreshAuth: (userId: string) => void,
  provisionFreshIdentity: () => Promise<string>,
): Promise<Identity> {
  const userId = await provisionFreshIdentity();
  // Register compensation immediately after the cross-system effect. Any
  // following profile/user/link failure must remove this fresh Auth identity.
  onFreshAuth(userId);
  await tx.profiles.create({
    data: {
      id: userId,
      tenant_id: tenantId,
      organization_id: organizationId,
      email,
      full_name: `${dto.first_name} ${dto.last_name}`,
      phone: dto.phone,
      status: 'active',
    },
  });
  await tx.public_users.create({
    data: {
      id: userId,
      tenant_id: tenantId,
      email,
      phone: dto.phone,
      first_name: dto.first_name,
      last_name: dto.last_name,
      status: 'active',
    },
  });
  return { userId, guardianId: null, fresh: true };
}

async function resolveGuardian(
  tx: Tx,
  dto: ImportGuardianLinkDto,
  tenantId: string,
  email: string,
  identity: Identity,
): Promise<string> {
  if (identity.guardianId) return identity.guardianId;
  const candidates = await tx.guardians.findMany({
    where: {
      tenant_id: tenantId,
      user_id: null,
      email: exactInsensitive(email),
    },
    select: { id: true },
    take: 2,
  });
  if (candidates.length > 1) {
    throw new ConflictException('Guardian identity is ambiguous');
  }
  const unattached = candidates[0];
  if (unattached) {
    await tx.guardians.update({
      where: { id: unattached.id, tenant_id: tenantId },
      data: { user_id: identity.userId, updated_at: new Date() },
    });
    return unattached.id;
  }
  const guardian = await tx.guardians.create({
    data: {
      tenant_id: tenantId,
      user_id: identity.userId,
      first_name: dto.first_name,
      last_name: dto.last_name,
      phone_primary: dto.phone,
      email,
      updated_at: new Date(),
    },
    select: { id: true },
  });
  return guardian.id;
}

export function commitGuardianImport(input: {
  prisma: PrismaService;
  dto: ImportGuardianLinkDto;
  tenantId: string;
  email: string;
  student: LockedStudent;
  onFreshAuth: (userId: string) => void;
  provisionFreshIdentity: () => Promise<string>;
  completeProvisioning: (
    tx: Tx,
    accountId: string,
  ) => Promise<{ provisioning_status: string; reconciliation_id: string }>;
}) {
  const {
    prisma,
    dto,
    tenantId,
    email,
    student,
    onFreshAuth,
    provisionFreshIdentity,
    completeProvisioning,
  } = input;
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw(
        Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${`guardian-import:${tenantId}:${email}`}, 0))`,
      );
      const rows = await tx.$queryRaw<LockedStudent[]>(Prisma.sql`
        SELECT id, organization_id
        FROM public.students
        WHERE id = ${student.id}::uuid
          AND tenant_id = ${tenantId}::uuid
          AND deleted_at IS NULL
        FOR UPDATE
      `);
      const locked = rows[0];
      if (!locked) throw new ConflictException('Student is no longer active');
      if (locked.organization_id !== student.organization_id) {
        throw new ConflictException('Student organization changed');
      }

      const existing = await resolveIdentity(tx, tenantId, email);
      const identity =
        existing ??
        (await provisionIdentity(
          tx,
          dto,
          tenantId,
          email,
          locked.organization_id,
          onFreshAuth,
          provisionFreshIdentity,
        ));
      const guardianId = await resolveGuardian(
        tx,
        dto,
        tenantId,
        email,
        identity,
      );

      await tx.user_roles.upsert({
        where: {
          user_id_tenant_id_organization_id_role: {
            user_id: identity.userId,
            tenant_id: tenantId,
            organization_id: locked.organization_id,
            role: 'parent',
          },
        },
        create: {
          user_id: identity.userId,
          tenant_id: tenantId,
          organization_id: locked.organization_id,
          role: 'parent',
        },
        update: { updated_at: new Date() },
      });
      await tx.student_guardians.updateMany({
        where: {
          tenant_id: tenantId,
          student_id: locked.id,
          is_primary_contact: true,
        },
        data: { is_primary_contact: false, updated_at: new Date() },
      });
      const link = await tx.student_guardians.upsert({
        where: {
          student_id_guardian_id: {
            student_id: locked.id,
            guardian_id: guardianId,
          },
        },
        create: {
          tenant_id: tenantId,
          student_id: locked.id,
          guardian_id: guardianId,
          relationship: dto.relationship.trim(),
          is_primary_contact: true,
          ...explicitLinkFlags(dto),
        },
        update: {
          relationship: dto.relationship.trim(),
          is_primary_contact: true,
          updated_at: new Date(),
        },
      });
      const result = {
        guardian_id: guardianId,
        student_id: locked.id,
        link_id: link.id,
        identity_reused: !identity.fresh,
      };
      const completion = await completeProvisioning(tx, identity.userId);
      return completion.provisioning_status === 'completed'
        ? result
        : { ...result, ...completion };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 20_000,
    },
  );
}
