import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { PrismaService } from '../prisma/prisma.service';
import { TenancyLifecycleTenantChoicesQueryDto } from '../tenancy-lifecycle/dto/tenant-choices.dto';
import { PLATFORM_INVITED_CEILING_REF } from './platform-administrator-invitation.helper';

@Injectable()
export class InvitationManagementGuard implements CanActivate {
  constructor(private readonly sources: AuthoritySourceResolver) {}

  canActivate(context: ExecutionContext) {
    const actor = requestGrantPrincipalId(context.switchToHttp().getRequest());
    return this.sources.operatorAtEffect(
      actor,
      'identity.platform_administrator.invitation_manage',
    );
  }
}

class PlatformInvitationChoiceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() version!: number;
  @ApiProperty() state!: string;
  @ApiProperty() masked_email!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

class PlatformInvitationPageDto {
  @ApiProperty({ type: [PlatformInvitationChoiceDto], maxItems: 100 })
  items!: PlatformInvitationChoiceDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ description: 'True on the last page' }) complete!: boolean;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

@ApiTags('Identity')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/tenants/:tenantId/administrator-invitations')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard, InvitationManagementGuard)
export class PlatformInvitationListController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Administrator invitation states for one tenant' })
  @ProjectedResponse(PlatformInvitationPageDto)
  async list(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() query: TenancyLifecycleTenantChoicesQueryDto,
  ) {
    const limit = Math.min(query.limit ?? 100, 100);
    const rows = await this.prisma.identity_invitations.findMany({
      where: {
        tenant_id: tenantId,
        purpose: 'staff',
        capability_ceiling_ref: PLATFORM_INVITED_CEILING_REF,
        ...(query.after ? { id: { gt: query.after } } : {}),
      },
      select: { id: true, version: true, state: true, created_at: true },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    // Only a keyed digest exists. Never project it, even partially.
    const items = rows
      .slice(0, limit)
      .map(({ id, version, state, created_at }) => ({
        id,
        version,
        state,
        created_at: created_at.toISOString(),
        masked_email: '***@***',
      }));
    return {
      items,
      pagination: 'LIVE_KEYSET' as const,
      complete: rows.length <= limit,
      next_cursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }
}
