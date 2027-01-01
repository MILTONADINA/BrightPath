import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
import { GUARDIAN_REVIEW_REFUSAL } from '../guardians/guardian-review-required';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  IdentityLearnerRelationshipDto,
  IdentityLearnerRelationshipEstablishDto,
  IdentityLearnerRelationshipListQueryDto,
  IdentityLearnerRelationshipPageDto,
  IdentityLearnerRelationshipRevokeDto,
  IdentityLearnerRelationshipTransitionDto,
} from './dto/identity-learner-relationship.dto';
import { LearnerRelationshipsService } from './learner-relationships.service';
import { relationshipActorContext } from './learner-relationships-access.helper';
import { RelationshipReleaseGate } from './learner-relationships-release.guard';
import { relationshipWriteCapability } from '../common/capabilities/identity.capabilities';
import type { RelationshipPurpose } from './learner-relationship.rules';

/**
 * Feature 21 learner relationships (US-21.8..US-21.10, FR-011, FR-017,
 * FR-018, FR-021, FR-022, FR-024). Every handler answers the release gate
 * first (FR-005), then the deny-by-default capability (OWNER-GRANT-001),
 * before any domain read.
 */
@ApiTags('Identity')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({
  description: 'Operation disabled or not found (uniform)',
})
@Controller()
@UseGuards(SupabaseGuard, RolesGuard)
export class LearnerRelationshipsController {
  constructor(
    private readonly relationships: LearnerRelationshipsService,
    private readonly release: RelationshipReleaseGate = new RelationshipReleaseGate(),
  ) {}

  @Post('relationships')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'Establish one purpose-specific learner relationship',
  })
  @ApiOkResponse({ type: IdentityLearnerRelationshipDto })
  establish(
    @Body() body: IdentityLearnerRelationshipEstablishDto,
    @Req() req: RoleScopedRequest,
  ) {
    this.release.purpose(body.purpose);
    this.release.capability(
      req.authorizedRoles ?? [],
      relationshipWriteCapability(body.purpose),
    );
    return this.relationships.establish(relationshipActorContext(req), body);
  }

  @Patch('relationships/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'Narrow, dispute or supersede one relationship (versioned)',
  })
  @ApiOkResponse({ type: IdentityLearnerRelationshipDto })
  transition(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: IdentityLearnerRelationshipTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.applyTransition(id, body, req);
  }

  @Post('relationships/:id/revoke')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Revoke one relationship (versioned, audited)' })
  @ApiOkResponse({ type: IdentityLearnerRelationshipDto })
  revoke(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: IdentityLearnerRelationshipRevokeDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.applyTransition(id, { ...body, transition: 'revoke' }, req);
  }

  private async applyTransition(
    id: string,
    body: IdentityLearnerRelationshipTransitionDto,
    req: RoleScopedRequest,
  ) {
    this.release.any();
    const ctx = relationshipActorContext(req);
    const current = await this.relationships.read(ctx, id);
    this.release.purpose(current.purpose);
    // P3-34: even a narrow or supersede could end access unilaterally.
    if (current.purpose === 'guardian') {
      throw new ForbiddenException(GUARDIAN_REVIEW_REFUSAL);
    }
    this.release.capability(
      req.authorizedRoles ?? [],
      relationshipWriteCapability(current.purpose as RelationshipPurpose),
    );
    return this.relationships.transition(ctx, id, body);
  }

  @Get('learners/:learnerId/relationships')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'List one learner relationships (keyset, at most 100)',
  })
  @ApiOkResponse({ type: IdentityLearnerRelationshipPageDto })
  list(
    @Param('learnerId', ParseUUIDPipe) learnerId: string,
    @Query() query: IdentityLearnerRelationshipListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    this.release.any();
    this.release.capability(req.authorizedRoles ?? [], 'relationship.read');
    return this.relationships.list(
      relationshipActorContext(req),
      learnerId,
      query,
    );
  }
}
