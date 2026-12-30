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
import { AdmissionsCapacityService } from './admissions-capacity.service';
import { ReserveCapacityDto } from './dto/reserve-capacity.dto';
import { AdmissionsCapacityReservationView } from './dto/admissions-command-response.dto';

/**
 * BP-ADMISSION-CAPACITY-RESERVE-001 route. AdmissionsReleaseGuard runs first and
 * denies with RELEASE.OPERATION.DISABLED while FIRST_SCHOOL_PORTAL_V1 does not
 * admit the row (FR-017). The route is metered 10 per minute per principal.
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
export class AdmissionsCapacityController {
  constructor(private readonly capacity: AdmissionsCapacityService) {}

  @Post('admissions/offers/:id/capacity-reservations')
  @HttpCode(201)
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @Throttle({ long: { limit: 10, ttl: 60000 } })
  @AdmissionsOperation('BP-ADMISSION-CAPACITY-RESERVE-001')
  @ApiOperation({
    summary: 'Reserve one exact admission place for a current offer',
  })
  @ApiParam({ name: 'id', description: 'Offer id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: AdmissionsCapacityReservationView,
    description: 'Place reserved (or original replayed)',
  })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED (profile) or RESOURCE.NOT_FOUND (unknown or out-of-scope offer)',
  })
  @ApiResponse({
    status: 409,
    description:
      'ADMISSIONS.CAPACITY.EXHAUSTED, ADMISSIONS.CAPACITY.NOT_CONFIGURED, ADMISSIONS.CAPACITY.ALREADY_RESERVED, ADMISSIONS.APPLICATION.STATE_CONFLICT or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  reserve(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReserveCapacityDto,
  ) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.capacity.reserve(tenant_id, id, dto, actorId);
  }
}
