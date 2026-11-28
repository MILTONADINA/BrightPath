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
import { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { mutationIdentity } from '../enrollments/enrollment-mutation-identity';
import {
  AdmissionsOperation,
  AdmissionsReleaseGuard,
} from './admissions-release.guard';
import { AdmissionsIdempotencyKeyGuard } from './admissions-idempotency-key.guard';
import { AdmissionsReviewService } from './admissions-review.service';
import { RecordReviewDto } from './dto/record-review.dto';
import { AdmissionsReviewView } from './dto/admissions-command-response.dto';

/**
 * BP-APPLICATION-REVIEW-001 route. AdmissionsReleaseGuard runs first and denies
 * with RELEASE.OPERATION.DISABLED while FIRST_SCHOOL_PORTAL_V1 does not admit the
 * row (FR-017), so this handler has no reachable success path in that profile.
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
export class AdmissionsReviewController {
  constructor(private readonly reviews: AdmissionsReviewService) {}

  @Post('admissions/applications/:id/reviews')
  @HttpCode(201)
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @AdmissionsOperation('BP-APPLICATION-REVIEW-001')
  @ApiOperation({
    summary: 'Record a conflict-checked application review (no decision)',
  })
  @ApiParam({ name: 'id', description: 'Application id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: AdmissionsReviewView,
    description: 'Review recorded',
  })
  @ApiResponse({
    status: 403,
    description:
      'RELEASE.OPERATION.DISABLED (profile) or ADMISSIONS.REVIEW.CONFLICT_DECLARED',
  })
  @ApiResponse({
    status: 404,
    description: 'RESOURCE.NOT_FOUND (unknown or out-of-scope application)',
  })
  @ApiResponse({
    status: 409,
    description:
      'ADMISSIONS.APPLICATION.STATE_CONFLICT or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  recordReview(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordReviewDto,
  ) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.reviews.recordReview(tenant_id, id, dto, actorId);
  }
}
