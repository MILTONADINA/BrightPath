import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { mutationIdentity } from '../enrollments/enrollment-mutation-identity';
import {
  AdmissionsOperation,
  AdmissionsReleaseGuard,
} from './admissions-release.guard';
import { AdmissionsIdempotencyKeyGuard } from './admissions-idempotency-key.guard';
import { AdmissionsLeadConversionService } from './admissions-lead-conversion.service';
import { AdmissionsLeadFollowUpService } from './admissions-lead-followup.service';
import { AdmissionsLeadQueryService } from './admissions-lead-query.service';
import {
  AdmissionsLeadConvertDto,
  AdmissionsLeadFollowUpDto,
  AdmissionsLeadListQueryDto,
} from './dto/admissions-lead-staff.dto';

/**
 * Staff-side lead routes (FR-013, FR-014, FR-015). The release guard denies every
 * route while FIRST_SCHOOL_PORTAL_V1 does not admit its row; the key guard and the
 * per-principal 30/min throttle apply to the two writes once it does.
 */
@ApiTags('Admissions')
@ApiBearerAuth('supabase-jwt')
@Controller()
@UseGuards(AdmissionsReleaseGuard, SupabaseGuard, RolesGuard)
export class AdmissionsLeadController {
  constructor(
    private readonly followUps: AdmissionsLeadFollowUpService,
    private readonly conversions: AdmissionsLeadConversionService,
    private readonly inbox: AdmissionsLeadQueryService,
  ) {}

  @Get('leads')
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @AdmissionsOperation('BP-LEAD-FOLLOWUP-001')
  @ApiOperation({
    summary: 'List the school lead inbox (keyset, limit <= 100)',
  })
  @ApiResponse({ status: 200, description: 'One page of leads' })
  @ApiResponse({ status: 400, description: 'Invalid pagination cursor' })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED (profile) or RESOURCE.NOT_FOUND (no grant or foreign school)',
  })
  list(@Req() req: Request, @Query() query: AdmissionsLeadListQueryDto) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.inbox.list(tenant_id, actorId, query);
  }

  @Post('leads/:id/follow-ups')
  @HttpCode(201)
  @UseGuards(AdmissionsIdempotencyKeyGuard)
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @AdmissionsOperation('BP-LEAD-FOLLOWUP-001')
  @ApiOperation({
    summary: 'Record one contact attempt and its truthful disposition',
  })
  @ApiParam({ name: 'id', description: 'Lead id', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Follow-up recorded' })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED (profile) or RESOURCE.NOT_FOUND (unknown, expired or out-of-scope lead)',
  })
  @ApiResponse({
    status: 409,
    description:
      'ADMISSIONS.LEAD.STATE_CONFLICT or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  @ApiResponse({
    status: 422,
    description:
      'ADMISSIONS.LEAD.OPTED_OUT, WRONG_RECIPIENT, FOLLOWUP_INVALID or OWNER_INVALID',
  })
  recordFollowUp(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdmissionsLeadFollowUpDto,
  ) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.followUps.record(tenant_id, id, dto, actorId);
  }

  @Post('leads/:id/conversion')
  @HttpCode(201)
  @UseGuards(AdmissionsIdempotencyKeyGuard)
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @AdmissionsOperation('BP-LEAD-CONVERSION-IDENTITY-001')
  @ApiOperation({
    summary: 'Convert one approved lead into one application lineage (DRAFT)',
  })
  @ApiParam({ name: 'id', description: 'Lead id', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Conversion (or the same lineage)' })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED (profile) or RESOURCE.NOT_FOUND (unknown, expired or out-of-scope lead)',
  })
  @ApiResponse({
    status: 409,
    description:
      'ADMISSIONS.LEAD.NOT_APPROVED, STATE_CONFLICT or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  convert(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdmissionsLeadConvertDto,
  ) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.conversions.convert(tenant_id, id, dto, actorId);
  }
}
