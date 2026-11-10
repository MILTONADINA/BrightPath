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
import { UniversityResearchEthicsService } from './university-research-ethics.service';
import { UniversityResearchCollectionService } from './university-research-collection.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  RecordCollectionDto,
  RecordEthicsApprovalDto,
  RevokeEthicsApprovalDto,
} from './dto/university-research-ethics.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';

const APPROVAL_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
  UserRole.HOD,
] as const;

const COLLECTION_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
  UserRole.HOD,
  UserRole.SENIOR_LECTURER,
  UserRole.LECTURER,
] as const;

/**
 * UniversityResearchEthicsController - FR-007 / US-77.4. Records and revokes
 * ethics scope, and gates each research-data collection. The role list is a
 * coarse gate; the service applies the approval check at the write instant.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchEthicsController {
  constructor(
    private readonly service: UniversityResearchEthicsService,
    private readonly collections: UniversityResearchCollectionService,
  ) {}

  @Post(':id/ethics-approvals')
  @Roles(...APPROVAL_ROLES)
  @ApiOperation({
    summary:
      'Record an effective-dated ethics and safety scope (subject classes and sites)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Ethics approval recorded' })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or window invalid',
  })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  recordApproval(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordEthicsApprovalDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.recordApproval(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }

  @Post(':id/ethics-approvals/:approvalId/revoke')
  @Roles(...APPROVAL_ROLES)
  @ApiOperation({
    summary:
      'Revoke an ethics approval; collection fails from the revocation instant',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'approvalId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Ethics approval revoked' })
  @ApiResponse({ status: 404, description: 'Ethics approval not found' })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  revokeApproval(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('approvalId', ParseUUIDPipe) approvalId: string,
    @Body() dto: RevokeEthicsApprovalDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.revokeApproval(
      universityAuthorizationContext(req),
      id,
      approvalId,
      dto,
    );
  }

  @Post(':id/collections')
  @Roles(...COLLECTION_ROLES)
  @ApiOperation({
    summary:
      'Record a research-data collection; refused before effect outside current ethics scope',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Collection recorded' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({ status: 409, description: 'RESEARCH.ETHICS.SCOPE_REVOKED' })
  recordCollection(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordCollectionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.collections.recordCollection(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }
}
