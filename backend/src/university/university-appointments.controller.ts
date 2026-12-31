import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { Roles } from '../auth/roles.decorator';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityAppointmentsService } from './university-appointments.service';
import {
  InstitutionModelAppointmentDto,
  InstitutionModelAppointmentEndDto,
  InstitutionModelAppointmentListQueryDto,
  InstitutionModelAppointmentPageDto,
  InstitutionModelAppointmentRecordDto,
} from './dto/university-appointments.dto';
import {
  ApiTertiaryMutationSuccess,
  ApiTertiaryReadOk,
  requireTertiaryIdempotencyKey,
} from './university-tertiary-http.helper';
import { TERTIARY_APPOINTMENT_ROLES } from './university-tertiary-roles';

/** features/feature-62 FR-018 / US-62.8: academic-office facts that grant nothing. */
@ApiTags('University appointments')
@Controller('university/appointments')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityAppointmentsController {
  constructor(private readonly appointments: UniversityAppointmentsService) {}

  @AdmitsSchoolGrant('tertiary.office.appointment.record')
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(...TERTIARY_APPOINTMENT_ROLES)
  @ApiOperation({
    summary:
      'Record an effective-dated office appointment bound to a current published unit and a valid staff assignment; creates no grant',
  })
  @ApiTertiaryMutationSuccess(
    InstitutionModelAppointmentDto,
    'The appointment fact (a retry returns the same fact)',
    409,
    422,
  )
  record(
    @Req() req: RoleScopedRequest,
    @Headers('idempotency-key') key: string | undefined,
    @Body() dto: InstitutionModelAppointmentRecordDto,
  ): Promise<InstitutionModelAppointmentDto> {
    requireTertiaryIdempotencyKey(key);
    return this.appointments.record(universityAuthorizationContext(req), dto);
  }

  @AdmitsSchoolGrant('tertiary.office.appointment.end')
  @Post(':id/end')
  @HttpCode(HttpStatus.OK)
  @Roles(...TERTIARY_APPOINTMENT_ROLES)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary:
      'End an office appointment; office-dependent actions deny from the next request',
  })
  @ApiTertiaryMutationSuccess(
    InstitutionModelAppointmentDto,
    'The ended appointment',
    409,
  )
  end(
    @Req() req: RoleScopedRequest,
    @Headers('idempotency-key') key: string | undefined,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InstitutionModelAppointmentEndDto,
  ): Promise<InstitutionModelAppointmentDto> {
    requireTertiaryIdempotencyKey(key);
    return this.appointments.end(universityAuthorizationContext(req), id, dto);
  }

  @AdmitsSchoolGrant('tertiary.office.appointment.read')
  @Get()
  @Roles(...TERTIARY_APPOINTMENT_ROLES)
  @ApiOperation({
    summary: 'Appointment history for one school (keyset, limit <= 100)',
  })
  @ApiTertiaryReadOk(InstitutionModelAppointmentPageDto, 'Appointment page')
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: InstitutionModelAppointmentListQueryDto,
  ): Promise<InstitutionModelAppointmentPageDto> {
    return this.appointments.list(universityAuthorizationContext(req), query);
  }
}
