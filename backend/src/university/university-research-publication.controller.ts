import {
  Body,
  Controller,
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
import { UniversityResearchPublicationService } from './university-research-publication.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { CreatePublicationDto } from './dto/university-research-publication.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityResearchPublicationView } from './dto/university-research-data-response.dto';

const SUPERVISOR_ROLES = [
  UserRole.ADMIN,
  UserRole.HOD,
  UserRole.SENIOR_LECTURER,
  UserRole.LECTURER,
] as const;

/**
 * UniversityResearchPublicationController - FR-017 / US-77.10. Records an external
 * publication for a project. The record never changes academic status.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchPublicationController {
  constructor(private readonly service: UniversityResearchPublicationService) {}

  @Post(':id/publications')
  @Roles(...SUPERVISOR_ROLES)
  @ApiOperation({
    summary:
      'Record an external publication with its provenance label (assigned supervisor)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchPublicationView,
    description:
      'Publication recorded; provenance is UNVERIFIED unless a configured source verified it',
  })
  @ApiResponse({
    status: 400,
    description:
      'Validation failed, invalid DOI or a claim of BrightPath publication',
  })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  createPublication(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreatePublicationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.createPublication(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }
}
