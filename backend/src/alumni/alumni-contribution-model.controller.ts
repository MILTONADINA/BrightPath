import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { CreateContributionOfferDto } from './dto/alumni-contribution-model.dto';
import {
  offerContribution,
  UNCONFIGURED_CONTRIBUTION_PORTS,
} from './alumni-contribution-model.helper';

@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard)
export class AlumniContributionModelController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Post(':alumniId/contribution-offers')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Record an in-kind or engagement contribution offer (OFFERED; never settled money)',
  })
  offer(
    @Param('alumniId', ParseUUIDPipe) alumniId: string,
    @Body() body: CreateContributionOfferDto,
    @Req() req: RoleScopedRequest,
  ) {
    return offerContribution(
      {
        prisma: this.prisma,
        audit: this.audit,
        ports: UNCONFIGURED_CONTRIBUTION_PORTS,
      },
      {
        tenantId: requireTenantId(req.user?.tenant_id),
        alumniId,
        // Same resolution as RolesGuard: `sub` (JWT) or the `userId` alias.
        actorUserId: req.user?.sub ?? req.user?.userId ?? null,
        scope: req.organizationScope,
      },
      body,
    );
  }
}
