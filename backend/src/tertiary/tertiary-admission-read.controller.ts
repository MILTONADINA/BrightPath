import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  TertiaryAdmissionCaseListQueryDto,
  TertiaryAdmissionCasePageView,
  TertiaryAdmissionCaseQueryDto,
  TertiaryAdmissionIdentifierReadView,
  TertiaryAdmissionOfferView,
  TertiaryCaseWaitlistView,
  TertiaryWaitlistPositionListQueryDto,
  TertiaryWaitlistPositionPageView,
} from './dto/tertiary-admission-read.dto';
import {
  CASE_QUEUE_READ_ROLES,
  IDENTIFIER_READ_ROLES,
  OFFER_READ_ROLES,
  WAITLIST_READ_ROLES,
} from './tertiary-admission-read.helper';
import { TertiaryAdmissionReadService } from './tertiary-admission-read.service';
import { tertiaryActor } from './tertiary-scope.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';

const NOT_FOUND =
  'TERTIARY.RESOURCE.NOT_FOUND (missing, other school or other tenant)';

/**
 * Staff read operations behind the admissions screens (feature 84 Screen
 * Requirements). The reviewer packet is the existing
 * `GET tertiary/applications/:id/packet` and is not duplicated here.
 */
@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tertiary/admissions')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryAdmissionReadController {
  constructor(private readonly reads: TertiaryAdmissionReadService) {}

  @Get('cases')
  @Roles(...CASE_QUEUE_READ_ROLES)
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Admissions queue: cases by programme, status and caller conflict (keyset)',
  })
  @ApiOkResponse({ type: TertiaryAdmissionCasePageView })
  @ApiNotFoundResponse({ description: NOT_FOUND })
  listCases(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryAdmissionCaseListQueryDto,
  ) {
    return this.reads.listCases(tertiaryActor(req), query);
  }

  @Get('cases/:id/offer')
  @Roles(...OFFER_READ_ROLES)
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Latest offer of a case with expiry, every offer version and response history',
  })
  @ApiOkResponse({ type: TertiaryAdmissionOfferView })
  @ApiNotFoundResponse({ description: NOT_FOUND })
  caseOffer(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TertiaryAdmissionCaseQueryDto,
  ) {
    return this.reads.caseOffer(tertiaryActor(req), id, query.organization_id);
  }

  @Get('cases/:id/waitlist')
  @Roles(...WAITLIST_READ_ROLES)
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({ summary: 'Waitlist positions of a case (staff only)' })
  @ApiOkResponse({ type: TertiaryCaseWaitlistView })
  @ApiNotFoundResponse({ description: NOT_FOUND })
  caseWaitlist(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TertiaryAdmissionCaseQueryDto,
  ) {
    return this.reads.caseWaitlist(
      tertiaryActor(req),
      id,
      query.organization_id,
    );
  }

  @Get('offerings/:id/waitlist')
  @Roles(...WAITLIST_READ_ROLES)
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary: 'Waitlist of a programme offering in priority order (staff only)',
  })
  @ApiOkResponse({ type: TertiaryWaitlistPositionPageView })
  @ApiNotFoundResponse({ description: NOT_FOUND })
  offeringWaitlist(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TertiaryWaitlistPositionListQueryDto,
  ) {
    return this.reads.offeringWaitlist(tertiaryActor(req), id, query);
  }

  @Get('enrolments/:id/admission-identifier')
  @Roles(...IDENTIFIER_READ_ROLES)
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Read-only admission number of an enrolment (null until allocated)',
  })
  @ApiOkResponse({ type: TertiaryAdmissionIdentifierReadView })
  @ApiNotFoundResponse({ description: NOT_FOUND })
  admissionIdentifier(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TertiaryAdmissionCaseQueryDto,
  ) {
    return this.reads.admissionIdentifier(
      tertiaryActor(req),
      id,
      query.organization_id,
    );
  }
}
