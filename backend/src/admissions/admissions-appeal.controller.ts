import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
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
import { AdmissionsAppealService } from './admissions-appeal.service';
import { FileAppealDto, ResolveAppealDto } from './dto/appeal.dto';
import { AdmissionsAppealView } from './dto/admissions-command-response.dto';

/**
 * BP-APPLICATION-APPEAL-001 routes (FR-011). The release guard denies both while
 * FIRST_SCHOOL_PORTAL_V1 does not admit the row; the key guard and the per-principal
 * throttle apply once it does.
 */
@ApiTags('Admissions')
@ApiBearerAuth('supabase-jwt')
@Controller()
@UseGuards(
  AdmissionsReleaseGuard,
  SupabaseGuard,
  RolesGuard,
  AdmissionsIdempotencyKeyGuard,
)
export class AdmissionsAppealController {
  constructor(private readonly appeals: AdmissionsAppealService) {}

  @Post('admissions/decisions/:id/appeals')
  @HttpCode(201)
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @AdmissionsOperation('BP-APPLICATION-APPEAL-001')
  @ApiOperation({
    summary: 'File an appeal against one admission decision (no state change)',
  })
  @ApiParam({ name: 'id', description: 'Decision id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: AdmissionsAppealView,
    description: 'Appeal filed as PENDING',
  })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED (profile) or RESOURCE.NOT_FOUND (unknown or out-of-scope decision)',
  })
  @ApiResponse({
    status: 409,
    description:
      'ADMISSIONS.APPEAL.DUPLICATE or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  fileAppeal(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: FileAppealDto,
  ) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.appeals.fileAppeal(tenant_id, id, dto, actorId);
  }

  @Post('admissions/appeals/:id/resolution')
  @HttpCode(201)
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @AdmissionsOperation('BP-APPLICATION-APPEAL-001')
  @ApiOperation({
    summary:
      'Resolve a pending appeal by an independent reviewer (original decision unchanged)',
  })
  @ApiParam({ name: 'id', description: 'Appeal id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: AdmissionsAppealView,
    description: 'Appeal resolved',
  })
  @ApiResponse({
    status: 403,
    description: 'ADMISSIONS.APPEAL.REVIEWER_CONFLICTED',
  })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED (profile) or RESOURCE.NOT_FOUND (unknown or out-of-scope appeal)',
  })
  @ApiResponse({
    status: 409,
    description:
      'ADMISSIONS.APPEAL.STATE_CONFLICT or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  resolveAppeal(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolveAppealDto,
  ) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.appeals.resolveAppeal(tenant_id, id, dto, actorId);
  }
}
