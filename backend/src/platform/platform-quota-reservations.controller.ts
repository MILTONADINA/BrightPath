import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { PlatformQuotaReservationsService } from './platform-quota-reservations.service';
import { ReconcileQuotaReservationDto } from './dto/reconcile-quota-reservation.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

/**
 * feature-36 FR-002 (BP-QUOTA-RESERVATION-001): operator decision on a HELD
 * seat unit. The decision comes only from the provisioning saga's proof.
 */
@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('platform/tenants/:id/quota-reservations')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformQuotaReservationsController {
  constructor(
    private readonly reservations: PlatformQuotaReservationsService,
  ) {}

  @Post(':rid/reconcile')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Decide one HELD seat unit from its provisioning proof (operator)',
  })
  @Roles(UserRole.PLATFORM_ADMIN)
  async reconcile(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('rid', ParseUUIDPipe) rid: string,
    @Body() dto: ReconcileQuotaReservationDto,
  ) {
    return this.reservations.reconcile(id, rid, dto);
  }
}
