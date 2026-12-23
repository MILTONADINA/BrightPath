/**
 * Request facts shared by the governed-record routes: server-derived actor and
 * tenant, the school the caller's role rows reach, the Idempotency-Key and the
 * keyset page query. No route here carries a release-operation id, so every one
 * is refused in a release runtime (feature 55 GR-10).
 */
import {
  BadRequestException,
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
  createParamDecorator,
} from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min, isUUID } from 'class-validator';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import {
  requestGrantPrincipalId,
  requestRoleScope,
  requestTenantId,
} from '../../common/request-identity';
import type { PrismaService } from '../../prisma/prisma.service';
import { hasValidatedBffPrincipal } from '../../auth/bff-request-intake.guard';
import { UserRole } from '../../auth/roles.decorator';
import type { SchoolScope } from './governed.ports';

export interface GovernedRequest {
  user?: {
    sub?: string | null;
    tenant_id?: string | null;
    actorSub?: string | null;
    impersonationSessionId?: string | null;
  };
  organizationScope?: ActorOrganizationScope;
}

/** Who may reach a school route. The authority ports grant; a role never does. */
export const SCHOOL_ROUTE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_ACADEMICS,
  UserRole.DIRECTOR_OF_STUDIES,
  UserRole.EXAM_OFFICER,
  UserRole.TEACHER,
];

export class GovernedPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class SchoolPageQueryDto extends GovernedPageQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organizationId!: string;
}

export class SchoolPublishDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organizationId!: string;
}

/** The Idempotency-Key header as a UUID, or 400 (Nest headers take no pipe). */
export const IdempotencyKey = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const value = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
    }>().headers['idempotency-key'];
    if (typeof value !== 'string' || !isUUID(value))
      throw new BadRequestException('Idempotency-Key must be a UUID.');
    return value;
  },
);

/** A platform operator acts through the BFF session only (ADR-007-A7). */
export function platformActor(req: GovernedRequest): string {
  if (!hasValidatedBffPrincipal(req)) {
    throw new ForbiddenException({
      code: 'AUTH.ROLE.INSUFFICIENT',
      message: 'This operation requires an operator BFF session.',
    });
  }
  return requestGrantPrincipalId(req);
}

/** The school the caller named, only if it is the tenant's and in their reach. */
export async function schoolActor(
  prisma: PrismaService,
  req: GovernedRequest,
  organizationId: string,
): Promise<{ scope: SchoolScope; actorId: string }> {
  const actorId = requestGrantPrincipalId(req);
  const tenantId = requestTenantId(req);
  const reach = requestRoleScope(req);
  const school =
    reach.tenantWide || reach.organizationIds.includes(organizationId)
      ? await prisma.organizations.findFirst({
          where: { id: organizationId, tenant_id: tenantId },
          select: { id: true },
        })
      : null;
  if (!school) throw new NotFoundException('School not found.');
  return { scope: { tenantId, organizationId }, actorId };
}
