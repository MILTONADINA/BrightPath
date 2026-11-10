import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { PlacementAssessmentSchemaDto } from './dto/placement-assessment-schema.dto';
import { ATTACHMENT_READ_ROLES } from './tvet-attachment-access';
import {
  tvetOrganizationCaller,
  TvetOrganizationRequest,
} from './tvet-organization-scope.helper';
import { TvetPlacementAssessmentSchemaService } from './tvet-placement-assessment-schema.service';

const scopeOf = (req: Request) =>
  tvetOrganizationCaller(req as Request & TvetOrganizationRequest)
    .organizationScope;

/** feature-92 FR-010: approved placement assessment schema per programme. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetPlacementAssessmentSchemaController {
  constructor(private readonly schemas: TvetPlacementAssessmentSchemaService) {}

  @Post('programs/:programId/placement-assessment-schemas')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({
    summary:
      'Publish the next versioned placement assessment schema (capability placement.assessment.schema.publish; idempotent by intent_id)',
  })
  @ApiParam({ name: 'programId', format: 'uuid' })
  @ApiBody({ type: PlacementAssessmentSchemaDto })
  publish(
    @Param('programId', ParseUUIDPipe) programId: string,
    @Body() dto: PlacementAssessmentSchemaDto,
    @Req() req: Request,
  ) {
    return this.schemas.publish(
      programId,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
      scopeOf(req),
    );
  }

  @Get('programs/:programId/placement-assessment-schemas/current')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({
    summary: 'Current published assessment schema of a programme',
  })
  @ApiParam({ name: 'programId', format: 'uuid' })
  current(
    @Param('programId', ParseUUIDPipe) programId: string,
    @Req() req: Request,
  ) {
    return this.schemas.current(
      programId,
      requireTenantId(req.user?.tenant_id),
      scopeOf(req),
    );
  }

  @Get('attachments/:id/assessment-requirements')
  @Roles(...ATTACHMENT_READ_ROLES)
  @ApiOperation({
    summary:
      'Required assessment components and assessor roles for a placement',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  requirements(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.schemas.requirements(
      id,
      requireTenantId(req.user?.tenant_id),
      scopeOf(req),
    );
  }
}
