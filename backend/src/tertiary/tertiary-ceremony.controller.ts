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
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { rolesForTertiaryCapability } from '../common/capabilities/tertiary-admission-progression.capabilities';
import { tertiaryActor } from './tertiary-scope.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';
import {
  TertiaryCancelRegistrationDto,
  TertiaryPublishCeremonyDto,
  TertiaryRecordAttendanceDto,
  TertiaryRegisterCeremonyDto,
} from './dto/tertiary-graduation.dto';
import { TertiaryCeremonyAttendanceService } from './tertiary-ceremony-attendance.service';
import { TertiaryCeremonyCancellationService } from './tertiary-ceremony-cancellation.service';
import { TertiaryCeremonyRegistrationService } from './tertiary-ceremony-registration.service';
import { TertiaryCeremonyService } from './tertiary-ceremony.service';
import {
  TertiaryCeremonyAttendanceView,
  TertiaryCeremonyRegistrationView,
  TertiaryCeremonyVersionView,
} from './dto/tertiary-graduation-response.dto';

/** Ceremony versions, idempotent registration and versioned attendance. */
@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tertiary')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryCeremonyController {
  constructor(
    private readonly ceremonies: TertiaryCeremonyService,
    private readonly registrations: TertiaryCeremonyRegistrationService,
    private readonly cancellations: TertiaryCeremonyCancellationService,
    private readonly attendance: TertiaryCeremonyAttendanceService,
  ) {}

  @Post('ceremonies')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...rolesForTertiaryCapability('tertiary.ceremony.manage'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Publish a ceremony version (a changed version cancels the old reservations)',
  })
  @ApiCreatedResponse({
    type: TertiaryCeremonyVersionView,
    description: 'Ceremony version published (or replayed)',
  })
  publish(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryPublishCeremonyDto,
  ) {
    return this.ceremonies.publish(tertiaryActor(req), dto);
  }

  @Post('ceremonies/:id/registrations')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...rolesForTertiaryCapability('tertiary.ceremony.manage'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary: 'Register an awarded participant (idempotent; one reservation)',
  })
  @ApiCreatedResponse({
    type: TertiaryCeremonyRegistrationView,
    description: 'Reservation recorded (or replayed)',
  })
  @ApiResponse({ status: 403, description: 'TERTIARY.AUDIENCE.MISMATCH' })
  @ApiResponse({
    status: 409,
    description: 'TERTIARY.CEREMONY.CAPACITY_FULL or TERTIARY.STATE.CONFLICT',
  })
  register(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryRegisterCeremonyDto,
  ) {
    return this.registrations.register(tertiaryActor(req), id, dto);
  }

  @Post('ceremonies/:id/registrations/:registrationId/cancel')
  @HttpCode(HttpStatus.OK)
  @Roles(...rolesForTertiaryCapability('tertiary.ceremony.manage'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Cancel a reservation; the registration and its history are retained',
  })
  @ApiOkResponse({
    type: TertiaryCeremonyRegistrationView,
    description: 'Reservation cancelled (or already cancelled)',
  })
  cancel(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('registrationId', ParseUUIDPipe) registrationId: string,
    @Body() dto: TertiaryCancelRegistrationDto,
  ) {
    return this.cancellations.cancel(
      tertiaryActor(req),
      id,
      registrationId,
      dto,
    );
  }

  @Post('ceremonies/:id/attendance')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...rolesForTertiaryCapability('tertiary.ceremony.attendance.record'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Record versioned attendance from check-in evidence (corrections append)',
  })
  @ApiCreatedResponse({
    type: TertiaryCeremonyAttendanceView,
    description: 'Attendance recorded (or the identical decision replayed)',
  })
  record(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryRecordAttendanceDto,
  ) {
    return this.attendance.record(tertiaryActor(req), id, dto);
  }
}
