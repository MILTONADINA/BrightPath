import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { LocalePolicySchoolQueryDto } from './dto/locale-policy-common.dto';
import {
  LocalePolicyArchiveSubjectDto,
  LocalePolicyCreateSubjectDto,
  LocalePolicySubjectDto,
  LocalePolicySubjectListQueryDto,
  LocalePolicySubjectPageDto,
  LocalePolicySupersedeSubjectDto,
} from './dto/locale-policy-subject.dto';
import {
  localePolicyActor,
  requireIntentId,
  type LocalePolicyRequest,
} from './locale-policy-request';
import {
  LocalePolicyRead,
  LocalePolicySchoolRoutes,
  LocalePolicyWrite,
} from './locale-policy-route.decorators';
import { LocalePolicySubjectWriteCheck } from './locale-policy-subject-write-check';
import { LocalePolicySubjectService } from './locale-policy-subject.service';
import { ProjectedResponse } from '../common/validation/response-projection';

/**
 * BP-ACADEMIC-SUBJECT-001 routes (US-24.2, FR-013), relative to /api/v1. The
 * spec's proposed `/academic/subjects` path is held by the legacy tenant-scoped
 * subject CRUD, so the versioned model is served at `/academic/subject-versions`
 * until the legacy routes are contracted (recorded as an open question).
 */
@Controller('academic/subject-versions')
@LocalePolicySchoolRoutes()
export class LocalePolicySubjectController {
  constructor(
    private readonly subjects: LocalePolicySubjectService,
    private readonly writeCheck: LocalePolicySubjectWriteCheck,
  ) {}

  @Post()
  @LocalePolicyWrite(
    'LOCALE_SUBJECT_CREATE',
    'Create a school subject definition (BP-ACADEMIC-SUBJECT-001)',
  )
  @ApiCreatedResponse({ type: LocalePolicySubjectDto })
  @ApiConflictResponse({
    description: 'LOCALE.SUBJECT_DUPLICATE (code or name, after normalisation)',
  })
  @ApiUnprocessableEntityResponse({
    description: 'LOCALE.CODE_INVALID, LOCALE.VARIANT_UNAVAILABLE',
  })
  create(
    @Request() req: LocalePolicyRequest,
    @Body() dto: LocalePolicyCreateSubjectDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LocalePolicySubjectDto> {
    requireIntentId(key, dto.intent_id);
    return this.subjects.create(localePolicyActor(req), dto);
  }

  @Post(':id/supersede')
  @LocalePolicyWrite(
    'LOCALE_SUBJECT_SUPERSEDE',
    'Write version N+1 (name, curriculum version); version N is kept',
  )
  @ApiCreatedResponse({ type: LocalePolicySubjectDto })
  @ApiConflictResponse({
    description: 'LOCALE.STALE_BASE_VERSION, LOCALE.SUBJECT_ARCHIVED',
  })
  supersede(
    @Request() req: LocalePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() school: LocalePolicySchoolQueryDto,
    @Body() dto: LocalePolicySupersedeSubjectDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LocalePolicySubjectDto> {
    requireIntentId(key, dto.intent_id);
    const actor = localePolicyActor(req);
    const scope = { ...actor, organizationId: school.organization_id };
    const session = req.user?.sessionId ?? null;
    return this.subjects.supersede(
      actor,
      id,
      school.organization_id,
      dto,
      (tx) => this.writeCheck.hold(tx, scope, session),
    );
  }

  @Post(':id/archive')
  @LocalePolicyWrite(
    'LOCALE_SUBJECT_ARCHIVE',
    'Archive: not selectable for new work; every reference still resolves',
  )
  @ApiCreatedResponse({ type: LocalePolicySubjectDto })
  archive(
    @Request() req: LocalePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() school: LocalePolicySchoolQueryDto,
    @Body() dto: LocalePolicyArchiveSubjectDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LocalePolicySubjectDto> {
    requireIntentId(key, dto.intent_id);
    const actor = localePolicyActor(req);
    return this.subjects.archive(actor, id, school.organization_id, dto);
  }

  @Get()
  @LocalePolicyRead(
    'LOCALE_SUBJECT_READ',
    "List the school's subjects (keyset, max 100)",
  )
  @ApiOkResponse({ type: LocalePolicySubjectPageDto })
  list(
    @Request() req: LocalePolicyRequest,
    @Query() q: LocalePolicySubjectListQueryDto,
  ): Promise<LocalePolicySubjectPageDto> {
    const actor = localePolicyActor(req);
    const { organization_id, limit, after, include_history } = q;
    return this.subjects.list(
      actor,
      organization_id,
      limit,
      after,
      include_history,
    );
  }

  @Get(':id')
  @LocalePolicyRead('LOCALE_SUBJECT_READ', 'Read one subject version')
  @ProjectedResponse(LocalePolicySubjectDto)
  get(
    @Request() req: LocalePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() school: LocalePolicySchoolQueryDto,
  ): Promise<LocalePolicySubjectDto> {
    return this.subjects.get(
      localePolicyActor(req),
      id,
      school.organization_id,
    );
  }
}
