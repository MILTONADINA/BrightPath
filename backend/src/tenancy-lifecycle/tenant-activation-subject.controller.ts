import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import { TenancyLifecycleActivationSubjectDto } from './dto/activation-subject.dto';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';

/**
 * BP-SAAS-ACTIVATE-001 supporting read (INV-AUTHZ-046, feature 36 first-school
 * ruling 2): the name the operator confirms against, admitted by saas.activate
 * only. It does not widen the label-gated GET /platform/tenants/:id.
 */
@ApiTags('Tenancy Lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'LIFECYCLE.OPERATION.NOT_GRANTED' })
@ApiNotFoundResponse({ description: 'Tenant not found' })
@Controller('platform/tenants/:tenantId')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class TenantActivationSubjectController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly prisma: PrismaService,
  ) {}

  @Get('activation-subject')
  @RequireMfaProof()
  @ApiOperation({
    summary: 'Name of the tenant to be activated (SAAS_ACTIVATE read)',
  })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ProjectedResponse(TenancyLifecycleActivationSubjectDto)
  async read(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Req() req: Request,
  ) {
    await this.authority.assertGranted(
      requestGrantPrincipalId(req),
      'saas.activate',
    );
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true },
    });
    if (!tenant) {
      throw new DomainException(ErrorCode.TENANT_NOT_FOUND, 'Tenant not found');
    }
    return tenant;
  }
}
