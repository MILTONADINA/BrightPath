import { replayDuty } from './tertiary-replay.helper';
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
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../auth/role-grants/stored-school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  TertiaryAllocateIdentifierDto,
  TertiaryEnrolDto,
} from './dto/tertiary-enrolment.dto';
import { TertiaryEnrolmentService } from './tertiary-enrolment.service';
import { TertiaryIdentifierService } from './tertiary-identifier.service';
import { tertiaryActor } from './tertiary-scope.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';
import {
  TertiaryAdmissionIdentifierView,
  TertiaryEnrolmentView,
} from './dto/tertiary-admission-response.dto';

/** Enrolment commit and server-side admission number allocation (FR-007). */
@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tertiary')
@UseGuards(SupabaseGuard, StoredSchoolCapabilityGuard)
export class TertiaryEnrolmentController {
  constructor(
    private readonly enrolments: TertiaryEnrolmentService,
    private readonly identifiers: TertiaryIdentifierService,
  ) {}

  @Post('enrolments')
  @HttpCode(HttpStatus.CREATED)
  @StoredSchoolCapability('tertiary.enrolment.create')
  @replayDuty('tertiary.enrolment.create')
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Commit an enrolment; the admission number is allocated server-side afterwards',
  })
  @ApiCreatedResponse({
    type: TertiaryEnrolmentView,
    description: 'Enrolment committed (or replayed)',
  })
  enrol(@Req() req: RoleScopedRequest, @Body() dto: TertiaryEnrolDto) {
    return this.enrolments.enrol(tertiaryActor(req), dto);
  }

  @Post('enrolments/:id/admission-identifier')
  @HttpCode(HttpStatus.OK)
  @StoredSchoolCapability('tertiary.enrolment.create')
  @replayDuty('tertiary.enrolment.create')
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Allocate (or replay) the admission number of a committed enrolment',
  })
  @ApiOkResponse({
    type: TertiaryAdmissionIdentifierView,
    description: 'Admission number; the same value on every replay',
  })
  @ApiResponse({
    status: 409,
    description: 'TERTIARY.ENROLMENT.NOT_COMMITTED or TERTIARY.POLICY.MISSING',
  })
  allocate(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryAllocateIdentifierDto,
  ) {
    return this.identifiers.allocateFor(tertiaryActor(req), id, dto);
  }
}
