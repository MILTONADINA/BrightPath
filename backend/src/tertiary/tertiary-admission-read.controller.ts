import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../auth/role-grants/stored-school-capability.guard';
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
  QUEUE_DUTIES,
  OFFER_DUTIES,
  WAITLIST_READ_ROLES,
} from './tertiary-admission-read.helper';
import { TertiaryAdmissionReadService } from './tertiary-admission-read.service';
import { tertiaryActor } from './tertiary-scope.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';

const NOT_FOUND =
  'TERTIARY.RESOURCE.NOT_FOUND (missing, other school or other tenant)';

@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Throttle(TERTIARY_STAFF_THROTTLE)
@Controller('tertiary/admissions')
@UseGuards(SupabaseGuard)
export class TertiaryAdmissionReadController {
  constructor(private readonly reads: TertiaryAdmissionReadService) {}

  @Get('cases')
  @UseGuards(StoredSchoolCapabilityGuard)
  @StoredSchoolCapability(...QUEUE_DUTIES)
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
  @UseGuards(StoredSchoolCapabilityGuard)
  @StoredSchoolCapability(...OFFER_DUTIES)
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
  @UseGuards(RolesGuard)
  @Roles(...WAITLIST_READ_ROLES)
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
  @UseGuards(RolesGuard)
  @Roles(...WAITLIST_READ_ROLES)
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
  @UseGuards(StoredSchoolCapabilityGuard)
  @StoredSchoolCapability('tertiary.enrolment.create')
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
