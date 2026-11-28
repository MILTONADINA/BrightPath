import {
  Body,
  Controller,
  Get,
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
import { UniversityResearchGrantsService } from './university-research-grants.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { CreatePurposeGrantDto } from './dto/university-research-drafts.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import {
  UniversityResearchDataGrantView,
  UniversityResearchParticipantDataAccessView,
} from './dto/university-research-data-response.dto';

const GRANTING_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
  UserRole.HOD,
] as const;

const HOLDER_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
  UserRole.HOD,
  UserRole.SENIOR_LECTURER,
  UserRole.LECTURER,
] as const;

/**
 * UniversityResearchGrantsController - FR-010. A purpose grant is issued
 * separately for each purpose; a participant-data check is answered only by a
 * participant_data grant.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchGrantsController {
  constructor(private readonly service: UniversityResearchGrantsService) {}

  @Post(':id/grants')
  @Roles(...GRANTING_ROLES)
  @ApiOperation({ summary: 'Grant one research data purpose to one holder' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchDataGrantView,
    description: 'Purpose grant recorded',
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  createGrant(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreatePurposeGrantDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.createGrant(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }

  @Get(':id/participant-data/access')
  @Roles(...HOLDER_ROLES)
  @ApiOperation({
    summary:
      'Check the participant-data purpose for the caller (draft access never satisfies it)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: UniversityResearchParticipantDataAccessView,
    description: 'Participant-data purpose granted',
  })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  participantDataAccess(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.participantDataAccess(
      universityAuthorizationContext(req),
      id,
    );
  }
}
