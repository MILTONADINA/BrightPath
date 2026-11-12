import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
  applyDecorators,
  type Type,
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
import type { TertiaryCapability } from '../common/capabilities/tertiary-admission-progression.capabilities';
import { rolesForAnyTertiaryCapability } from './tertiary-graduation-read.helper';
import { tertiaryActor } from './tertiary-scope.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';
import { TertiaryGraduationReadService } from './tertiary-graduation-read.service';
import {
  TertiaryGraduationAwardListQueryDto,
  TertiaryGraduationAwardPageDto,
  TertiaryGraduationCeremonyListQueryDto,
  TertiaryGraduationCeremonyPageDto,
  TertiaryGraduationCertificateListQueryDto,
  TertiaryGraduationCertificatePageDto,
  TertiaryGraduationClearanceListQueryDto,
  TertiaryGraduationClearancePageDto,
  TertiaryGraduationInvitationListQueryDto,
  TertiaryGraduationInvitationPageDto,
  TertiaryGraduationRegistrationListQueryDto,
  TertiaryGraduationRegistrationPageDto,
} from './dto/tertiary-graduation-read.dto';

/**
 * One staff read: granted only to holders of a capability that already
 * operates on that resource (no new capability; deny-by-default while
 * OWNER-GRANT-001 is undecided), staff-throttled, keyset-paged, and the
 * opaque TERTIARY.RESOURCE.NOT_FOUND for a school or resource out of scope.
 */
function GraduationRead(
  summary: string,
  page: Type<unknown>,
  ...capabilities: TertiaryCapability[]
) {
  return applyDecorators(
    Roles(...rolesForAnyTertiaryCapability(...capabilities)),
    Throttle(TERTIARY_STAFF_THROTTLE),
    ApiOperation({ summary: `${summary} (keyset, default 25, limit <= 100)` }),
    ApiOkResponse({ type: page }),
    ApiNotFoundResponse({
      description: 'TERTIARY.RESOURCE.NOT_FOUND (opaque scope)',
    }),
  );
}

/** Separate read projections of the graduation lane (feature 84, US-84.9, US-84.10). */
@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tertiary/graduation')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryGraduationReadController {
  constructor(private readonly reads: TertiaryGraduationReadService) {}

  @Get('awards')
  @GraduationRead(
    'List awards with their exact classification authority',
    TertiaryGraduationAwardPageDto,
    'tertiary.award.record',
    'tertiary.award.classify',
  )
  awards(@Req() req: RoleScopedRequest, @Query() query: TertiaryGraduationAwardListQueryDto) {
    return this.reads.awards(tertiaryActor(req), query);
  }

  @Get('clearances')
  @GraduationRead(
    'List clearance records (never an earned result)',
    TertiaryGraduationClearancePageDto,
    'tertiary.clearance.record',
    'tertiary.clearance.restrict',
  )
  clearances(@Req() req: RoleScopedRequest, @Query() query: TertiaryGraduationClearanceListQueryDto) {
    return this.reads.clearances(tertiaryActor(req), query);
  }

  @Get('ceremonies')
  @GraduationRead(
    'List ceremony versions',
    TertiaryGraduationCeremonyPageDto,
    'tertiary.ceremony.manage',
    'tertiary.ceremony.attendance.record',
  )
  ceremonies(@Req() req: RoleScopedRequest, @Query() query: TertiaryGraduationCeremonyListQueryDto) {
    return this.reads.ceremonies(tertiaryActor(req), query);
  }

  @Get('ceremonies/:id/registrations')
  @GraduationRead(
    'List registrations of one ceremony with events and attendance versions',
    TertiaryGraduationRegistrationPageDto,
    'tertiary.ceremony.manage',
    'tertiary.ceremony.attendance.record',
  )
  registrations(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TertiaryGraduationRegistrationListQueryDto,
  ) {
    return this.reads.registrations(tertiaryActor(req), id, query);
  }

  @Get('certificates')
  @GraduationRead(
    'List certificate lineage (no bytes, no signature)',
    TertiaryGraduationCertificatePageDto,
    'tertiary.certificate.issue',
  )
  certificates(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryGraduationCertificateListQueryDto,
  ) {
    return this.reads.certificates(tertiaryActor(req), query);
  }

  @Get('alumni-invitations')
  @GraduationRead(
    'List alumni invitations (state only, no recipient detail)',
    TertiaryGraduationInvitationPageDto,
    'tertiary.alumni.invite',
  )
  invitations(@Req() req: RoleScopedRequest, @Query() query: TertiaryGraduationInvitationListQueryDto) {
    return this.reads.invitations(tertiaryActor(req), query);
  }
}
