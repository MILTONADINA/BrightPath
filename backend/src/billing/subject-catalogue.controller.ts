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
import { SchoolDutyFactorGuard } from '../common/guards/school-duty-factor.guard';
import { requireSchoolCapability } from '../auth/role-grants/school-capability-holding.helper';
import { secondFactorProven } from '../auth/role-grants/session-second-factor';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import {
  DraftSubjectCatalogueDto,
  ListSubjectCatalogueDto,
  SubjectCatalogueSchoolDto,
} from './dto/subject-catalogue.dto';
import {
  SubjectCatalogueDraftGuard,
  SubjectCataloguePublishGuard,
  SubjectCatalogueReadGuard,
} from './subject-catalogue.guards';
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

// An impersonated request carries no grant authority.
const actorOf = (req: Request) => ({
  userId: requestGrantPrincipalId(req),
  tenantId: requestTenantId(req),
});

/** STRUCT-SUBJ-001..004: a school's core-subject designation records. */
@ApiTags('Subject catalogue')
@ApiBearerAuth('supabase-jwt')
@Controller('subject-catalogue')
@UseGuards(SupabaseGuard)
export class SubjectCatalogueController {
  constructor(private readonly svc: SubjectCatalogueService) {}

  @Post('drafts')
  @SkipRoles()
  @UseGuards(SchoolDutyFactorGuard, SubjectCatalogueDraftGuard)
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
    return this.svc.draft(
      {
        ...actorOf(req),
        authorize: (tx) =>
          requireSchoolCapability(
            req,
            dto.organization_id,
            'academic.subject.write',
            tx,
            secondFactorProven(req),
          ),
      },
      dto,
      key,
    );
  }

  // Authority is the school's named approver, checked in the service; a role
  // neither grants nor is required (STRUCT-SUBJ-002).
  @Post('drafts/:draftId/publish')
  @UseGuards(SchoolDutyFactorGuard, SubjectCataloguePublishGuard)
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

  // A subject grant at the school, or the school's named approver.
  @Get('drafts')
  @SkipRoles()
  @UseGuards(SubjectCatalogueReadGuard)
  @ApiOperation({ summary: 'List a school drafts and their publications' })
  @ProjectedResponse(SubjectCataloguePageDto, {
    description: 'Keyset page, at most 100 rows',
  })
  @ApiForbiddenResponse({ description: 'Not scoped to this school' })
  list(@Req() req: Request, @Query() query: ListSubjectCatalogueDto) {
    return this.svc.list(actorOf(req), query);
  }
}
