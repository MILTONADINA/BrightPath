import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import {
  requireRequestTenantId,
  requireRequestUserId,
} from '../common/guards/request-user-id';
import {
  DraftSubjectCatalogueDto,
  ListSubjectCatalogueDto,
  SubjectCatalogueSchoolDto,
} from './dto/subject-catalogue.dto';
import { SubjectCatalogueService } from './subject-catalogue.service';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  SubjectCatalogueDraftResponseDto,
  SubjectCataloguePageDto,
  SubjectCatalogueVersionResponseDto,
} from './dto/subject-catalogue-response.dto';

type Request = RoleScopedRequest & {
  headers: Record<string, string | string[] | undefined>;
};

function idempotencyKey(req: Request): string {
  const key = req.headers['idempotency-key'];
  if (typeof key !== 'string' || !key.trim() || key.length > 128) {
    throw new BadRequestException(
      'An Idempotency-Key header of 1 to 128 characters is required',
    );
  }
  return key;
}

function assertSchool(req: Request, organizationId: string): void {
  assertScopeCoversOrganization(
    req.organizationScope ?? { tenantWide: false, organizationIds: [] },
    organizationId,
  );
}

const actorOf = (req: Request) => ({
  userId: requireRequestUserId(req),
  tenantId: requireRequestTenantId(req),
});

/** STRUCT-SUBJ-001..004: a school's core-subject designation records. */
@ApiTags('Subject catalogue')
@ApiBearerAuth('supabase-jwt')
@Controller('subject-catalogue')
@UseGuards(SupabaseGuard, RolesGuard)
export class SubjectCatalogueController {
  constructor(private readonly svc: SubjectCatalogueService) {}

  @Post('drafts')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Draft a core-subject designation' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(SubjectCatalogueDraftResponseDto, { created: true })
  @ApiForbiddenResponse({ description: 'Not scoped to this school' })
  @ApiNotFoundResponse({ description: 'SUBJECT_CATALOGUE_SCHOOL_NOT_FOUND' })
  @ApiConflictResponse({ description: 'SUBJECT_CATALOGUE_KEY_REUSED' })
  @ApiUnprocessableEntityResponse({
    description: 'SUBJECT_CATALOGUE_SUBJECT_UNKNOWN',
  })
  draft(@Req() req: Request, @Body() dto: DraftSubjectCatalogueDto) {
    const key = idempotencyKey(req);
    assertSchool(req, dto.organization_id);
    return this.svc.draft(actorOf(req), dto, key);
  }

  // Authority is the school's named approver, checked in the service; a role
  // neither grants nor is required (STRUCT-SUBJ-002).
  @Post('drafts/:draftId/publish')
  @SkipRoles()
  @ApiOperation({ summary: 'Publish a draft as the school-named approver' })
  @ApiParam({ name: 'draftId', format: 'uuid' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(SubjectCatalogueVersionResponseDto, { created: true })
  @ApiForbiddenResponse({
    description:
      'SUBJECT_CATALOGUE_SELF_PUBLISH_REFUSED or SUBJECT_CATALOGUE_APPROVER_REQUIRED',
  })
  @ApiNotFoundResponse({ description: 'SUBJECT_CATALOGUE_DRAFT_NOT_FOUND' })
  @ApiConflictResponse({
    description:
      'SUBJECT_CATALOGUE_STALE_BASE, _ALREADY_PUBLISHED, _KEY_REUSED or _CHANGED_CONCURRENTLY',
  })
  publish(
    @Req() req: Request,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: SubjectCatalogueSchoolDto,
  ) {
    const key = idempotencyKey(req);
    return this.svc.publish(actorOf(req), draftId, dto, key);
  }

  @Get('drafts')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DIRECTOR_OF_STUDIES)
  @ApiOperation({ summary: 'List a school drafts and their publications' })
  @ProjectedResponse(SubjectCataloguePageDto, {
    description: 'Keyset page, at most 100 rows',
  })
  @ApiForbiddenResponse({ description: 'Not scoped to this school' })
  list(@Req() req: Request, @Query() query: ListSubjectCatalogueDto) {
    assertSchool(req, query.organization_id);
    return this.svc.list(actorOf(req), query);
  }
}
