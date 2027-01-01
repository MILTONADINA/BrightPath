import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { Prisma } from '@prisma/client';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { schoolGrantAuthority } from '../auth/role-grants/role-grant-school-authority.helper';
import { PrismaService } from '../prisma/prisma.service';
import { guardianReadWhere } from './guardians-access.helper';

/** Never project a sibling school's guardian. First attachment is a separate path. */
export async function requireLinkableGuardian(
  db: Pick<Prisma.TransactionClient, 'guardians'>,
  tenant: string,
  school: string,
  id: string,
) {
  if (typeof id !== 'string' || !isUUID(id))
    throw new NotFoundException('Guardian not found');
  const scope = { tenantWide: false, organizationIds: [school] };
  const local = await db.guardians.findFirst({
    where: { id, ...guardianReadWhere(tenant, scope) },
    select: { id: true },
  });
  if (local) return;
  const unlinked = await db.guardians.findFirst({
    where: {
      id,
      tenant_id: tenant,
      student_guardians: { none: { tenant_id: tenant } },
    },
    select: { id: true },
  });
  if (!unlinked) throw new NotFoundException('Guardian not found');
}

export async function linkSchool(
  db: Pick<Prisma.TransactionClient, '$queryRaw'>,
  tenantId: string,
  principalId: string,
  student: string,
) {
  if (typeof student !== 'string' || !isUUID(student))
    throw new ForbiddenException();
  const grant = schoolGrantAuthority(
    { tenantId, principalId, impersonated: false },
    Prisma.sql`s.tenant_id`,
    Prisma.sql`s.organization_id`,
    new Date(),
  );
  const [row] = await db.$queryRaw<{ school: string }[]>(Prisma.sql`
    SELECT s.organization_id AS school FROM public.students s
    JOIN public.organizations o ON o.id=s.organization_id AND o.tenant_id=s.tenant_id
    WHERE s.tenant_id=${tenantId}::uuid AND s.id=${student}::uuid
      AND o.type='school' AND o.is_active AND o.archived_at IS NULL AND ${grant}`);
  if (!row?.school) throw new ForbiddenException();
  return row.school;
}

@Injectable()
export class GuardianLinkAdminGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<
      RoleScopedRequest & {
        body: { student_id: string; guardian_id: string };
      }
    >();
    const school = await linkSchool(
      this.prisma,
      requestTenantId(req),
      requestGrantPrincipalId(req),
      req.body?.student_id,
    );
    await requireLinkableGuardian(
      this.prisma,
      requestTenantId(req),
      school,
      req.body.guardian_id,
    );
    req.organizationScope = { tenantWide: false, organizationIds: [school] };
    return true;
  }
}
