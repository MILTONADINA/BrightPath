import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import { CancellationTermsService } from './cancellation-terms.service';
import {
  CancellationTermsDraftDto,
  CancellationTermsPageQueryDto,
  CancellationTermsPublishDto,
  CancellationTermsSchoolPageDto,
  CancellationTermsVersionDto,
  CancellationTermsVersionPageDto,
} from './dto/cancellation-terms.dto';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';

/** Feature 36 FR-018b: the platform operators' cancellation terms. */
@ApiTags('Tenancy Lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'LIFECYCLE.OPERATION.NOT_GRANTED or LIFECYCLE.STEP_UP.REQUIRED',
})
@Controller('platform/cancellation-terms')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class CancellationTermsController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly terms: CancellationTermsService,
  ) {}

  @Get('organizations')
  @ApiOperation({ summary: 'Choose an organization by name' })
  @ApiOkResponse({ type: CancellationTermsSchoolPageDto })
  async organizations(
    @Query() query: CancellationTermsPageQueryDto,
    @Req() req: Request,
  ) {
    await this.mayRead(req);
    return this.terms.schools(query.cursor);
  }

  @Get(':tenantId/versions')
  @ApiOperation({ summary: 'List the latest 100 terms versions' })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiOkResponse({ type: CancellationTermsVersionPageDto })
  async versions(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Req() req: Request,
  ) {
    await this.mayRead(req);
    return this.terms.versions(tenantId);
  }

  @Post(':tenantId/versions')
  @SkipIdempotency()
  @ApiOperation({ summary: 'Draft a new terms version' })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiCreatedResponse({ type: CancellationTermsVersionDto })
  @ApiConflictResponse({ description: 'Intent reuse' })
  async draft(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CancellationTermsDraftDto,
    @Req() req: Request,
  ) {
    const actor = requestGrantPrincipalId(req);
    await this.authority.assert(actor, 'saas.cancellation_terms.draft', req);
    return this.terms.draft(actor, tenantId, dto, (tx) =>
      this.authority.assert(
        actor,
        'saas.cancellation_terms.draft',
        req,
        undefined,
        tx,
      ),
    );
  }

  @Post(':tenantId/versions/:versionId/publications')
  @SkipIdempotency()
  @ApiOperation({ summary: 'Publish a draft another person wrote' })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiParam({ name: 'versionId', format: 'uuid' })
  @ApiCreatedResponse({ type: CancellationTermsVersionDto })
  @ApiConflictResponse({ description: 'TENANT.CANCELLATION.CONFLICT' })
  async publish(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body() dto: CancellationTermsPublishDto,
    @Req() req: Request,
  ) {
    const actor = requestGrantPrincipalId(req);
    await this.authority.assert(actor, 'saas.cancellation_terms.publish', req);
    return this.terms.publish(
      actor,
      tenantId,
      versionId,
      dto.reviewed_version,
      (tx) =>
        this.authority.assert(
          actor,
          'saas.cancellation_terms.publish',
          req,
          undefined,
          tx,
        ),
    );
  }

  /** Reads admit a holder of either duty: the publisher must see the draft. */
  private async mayRead(req: Request) {
    const actor = requestGrantPrincipalId(req);
    await this.authority
      .assertGranted(actor, 'saas.cancellation_terms.draft', req)
      .catch(() =>
        this.authority.assertGranted(
          actor,
          'saas.cancellation_terms.publish',
          req,
        ),
      );
  }
}
