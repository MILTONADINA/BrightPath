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
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ApiGraduationReadOk } from './tertiary-graduation-read-docs.helper';
import { tertiaryActor } from './tertiary-scope.helper';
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
  @ApiGraduationReadOk(
    'List awards with their exact classification authority',
    TertiaryGraduationAwardPageDto,
    'tertiary.award.record',
    'tertiary.award.classify',
  )
  awards(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryGraduationAwardListQueryDto,
  ): Promise<TertiaryGraduationAwardPageDto> {
    return this.reads.awards(tertiaryActor(req), query);
  }

  @Get('clearances')
  @ApiGraduationReadOk(
    'List clearance records (never an earned result)',
    TertiaryGraduationClearancePageDto,
    'tertiary.clearance.record',
    'tertiary.clearance.restrict',
  )
  clearances(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryGraduationClearanceListQueryDto,
  ): Promise<TertiaryGraduationClearancePageDto> {
    return this.reads.clearances(tertiaryActor(req), query);
  }

  @Get('ceremonies')
  @ApiGraduationReadOk(
    'List ceremony versions',
    TertiaryGraduationCeremonyPageDto,
    'tertiary.ceremony.manage',
    'tertiary.ceremony.attendance.record',
  )
  ceremonies(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryGraduationCeremonyListQueryDto,
  ): Promise<TertiaryGraduationCeremonyPageDto> {
    return this.reads.ceremonies(tertiaryActor(req), query);
  }

  @Get('ceremonies/:id/registrations')
  @ApiGraduationReadOk(
    'List registrations of one ceremony with events and attendance versions',
    TertiaryGraduationRegistrationPageDto,
    'tertiary.ceremony.manage',
    'tertiary.ceremony.attendance.record',
  )
  registrations(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TertiaryGraduationRegistrationListQueryDto,
  ): Promise<TertiaryGraduationRegistrationPageDto> {
    return this.reads.registrations(tertiaryActor(req), id, query);
  }

  @Get('certificates')
  @ApiGraduationReadOk(
    'List certificate lineage (no bytes, no signature)',
    TertiaryGraduationCertificatePageDto,
    'tertiary.certificate.issue',
  )
  certificates(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryGraduationCertificateListQueryDto,
  ): Promise<TertiaryGraduationCertificatePageDto> {
    return this.reads.certificates(tertiaryActor(req), query);
  }

  @Get('alumni-invitations')
  @ApiGraduationReadOk(
    'List alumni invitations (state only, no recipient detail)',
    TertiaryGraduationInvitationPageDto,
    'tertiary.alumni.invite',
  )
  invitations(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryGraduationInvitationListQueryDto,
  ): Promise<TertiaryGraduationInvitationPageDto> {
    return this.reads.invitations(tertiaryActor(req), query);
  }
}
