import {
  Injectable,
  CanActivate,
  ExecutionContext,
  NotFoundException,
} from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';

/**
 * Guard for routes that take a `:userId` path param and operate on THAT user
 * (not the caller). Several security/MFA tables (user_mfa, trusted_devices,
 * backup_codes) carry no tenant_id, so a privileged caller could otherwise
 * read or mutate another tenant's records by passing an arbitrary :userId
 * (cross-tenant MFA enable/disable/backup-code takeover). This guard verifies
 * the target user lives in the caller's tenant via their profile (the same
 * pattern as SecurityWriteService.assertSameTenant) and returns 404 on a miss,
 * so existence is never leaked across tenants.
 *
 * Routes without a `:userId` param pass through unchanged.
 */
@Injectable()
export class SameTenantUserGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context
      .switchToHttp()
      .getRequest<Request & Partial<RoleScopedRequest>>();
    // Express types a route param as string | string[]; narrow to a non-empty
    // string. A missing/malformed param passes through (the route's
    // ParseUUIDPipe rejects a bad id with 400 at the handler).
    const userId = req.params?.userId;
    if (typeof userId !== 'string' || userId.length === 0) return true;

    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new NotFoundException('User not found');
    const callerId = req.user?.sub;

    const target = await this.prisma.profiles.findFirst({
      where: { id: userId, tenant_id: tenantId },
      select: { id: true, organization_id: true },
    });
    if (!target) throw new NotFoundException('User not found');
    if (callerId === userId) return true;
    if (
      !req.organizationScope ||
      !scopeCoversOrganization(
        req.organizationScope,
        target.organization_id ?? null,
      )
    ) {
      throw new NotFoundException('User not found');
    }
    return true;
  }
}
