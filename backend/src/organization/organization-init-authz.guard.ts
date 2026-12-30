import { assertNotPlatformAccount } from '../auth/role-grants/platform-account-refusal.helper';
import { ForbiddenException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Raw user_roles.role values that legitimately OWN a tenant, i.e. the roles the
 * signup path itself grants:
 *   - initialize_tenant_for_group_signup -> 'owner'
 *     (supabase/migrations/20260120000001_manual_rpc_fix.sql)
 * plus its canonical school_owner alias. School/admin roles do not own tenant
 * governance and therefore cannot resume this endpoint from membership alone.
 *
 * A caller holding one of these is RESUMING their own signup, so the
 * initialize endpoint re-points them at the tenant they already own instead of
 * minting a second one.
 */
export const TENANT_OWNING_ROLES = ['owner', 'school_owner'] as const;

export interface InitializationScope {
  /** Non-null => resume this tenant instead of calling the signup RPC. */
  resumeTenantId: string | null;
}

/**
 * Fail-closed authorization for POST /organization/initialize.
 *
 * The route carries @SkipRoles() because genuine self-service signup happens
 * BEFORE the caller has any role — that flow must keep working. But "no role
 * policy" was being read as "no restriction": any authenticated principal
 * (student, parent, teacher, nurse) could POST it, get a brand-new tenant
 * minted, have their own profile re-pointed at it and be granted school_admin
 * there.
 *
 * The authorization input is the caller's real membership state, and it must be
 * RESOLVED, not assumed:
 *   - holds a tenant-owning role  -> resume that tenant (signup retry)
 *   - no tenant AND no roles      -> genuine first-time signup, allow
 *   - already bound to a tenant   -> DENY (logged), because we cannot prove
 *     this caller is entitled to provision a new tenant and re-point himself
 *     into it.
 */
export async function resolveInitializationScope(
  prisma: PrismaService,
  userId: string,
  logger: Logger,
): Promise<InitializationScope> {
  // INV-AUTHZ-356: asked first, so nothing below runs for a platform account.
  await assertNotPlatformAccount(prisma, userId);

  const owning = await prisma.user_roles.findFirst({
    where: { user_id: userId, role: { in: [...TENANT_OWNING_ROLES] } },
    select: { tenant_id: true },
  });
  if (owning?.tenant_id) {
    return { resumeTenantId: owning.tenant_id };
  }

  // Any tenant-scoped role at all means this account already belongs to a
  // school. RolesGuard only ever authorizes a principal that has such a row,
  // so this is the state every non-signup caller is in.
  const membership = await prisma.user_roles.findFirst({
    where: { user_id: userId, tenant_id: { not: null } },
    select: { tenant_id: true, role: true },
  });
  if (membership?.tenant_id) {
    logger.warn(
      `Blocked organization initialize: user=${userId} already belongs to ` +
        `tenant=${membership.tenant_id} as role=${membership.role} and holds ` +
        `no tenant-owning role`,
    );
    throw new ForbiddenException(
      'Your account already belongs to an organization. Ask an administrator ' +
        'to provision a new organization for you.',
    );
  }

  // user_roles alone is NOT sufficient evidence of membership. A profile can be
  // bound to a tenant with every role row gone — most importantly after staff
  // offboarding, which deletes the tenant-scoped user_roles rows and leaves
  // profiles.tenant_id in place (staff-offboarding.helper.ts). Checking only
  // user_roles would read a just-offboarded teacher as "brand-new user, no
  // roles" and let them mint a fresh tenant and self-grant school_admin in it —
  // the exact escalation this guard exists to stop. Genuine first-time signup
  // has profiles.tenant_id NULL (schema.prisma model profiles:
  // `tenant_id String? @db.Uuid`), so this clause cannot block it.
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (profile?.tenant_id) {
    logger.warn(
      `Blocked organization initialize: user=${userId} profile is already ` +
        `bound to tenant=${profile.tenant_id} with no tenant-owning role`,
    );
    throw new ForbiddenException(
      'Your account already belongs to an organization. Ask an administrator ' +
        'to provision a new organization for you.',
    );
  }

  return { resumeTenantId: null };
}
