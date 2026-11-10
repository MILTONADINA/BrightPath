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
import {
  CompleteInKindDto,
  CorrectInKindDto,
} from './dto/alumni-contribution-custody.dto';
import { completeInKindCustody } from './alumni-contribution-custody.helper';
import { correctInKindAcceptance } from './alumni-contribution-correction.helper';

@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('alumni/contributions')
@UseGuards(SupabaseGuard, RolesGuard)
export class AlumniContributionCustodyController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Post(':id/complete')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Attach independent custody evidence to an in-kind acceptance (FR-008)',
  })
  complete(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CompleteInKindDto,
    @Req() req: RoleScopedRequest,
  ) {
    return completeInKindCustody(
      { prisma: this.prisma, audit: this.audit },
      {
        tenantId: requireTenantId(req.user?.tenant_id),
        actorUserId: req.user?.sub ?? req.user?.userId ?? null,
        scope: req.organizationScope,
      },
      id,
      body,
    );
  }

  @Post(':id/corrections')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Append a linked correction to an in-kind acceptance; the original is retained (FR-008)',
  })
  correct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CorrectInKindDto,
    @Req() req: RoleScopedRequest,
  ) {
    return correctInKindAcceptance(
      { prisma: this.prisma, audit: this.audit },
      {
        tenantId: requireTenantId(req.user?.tenant_id),
        actorUserId: req.user?.sub ?? req.user?.userId ?? null,
        scope: req.organizationScope,
      },
      id,
      body,
    );
  }
}
