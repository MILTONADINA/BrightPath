import { Controller, Get, Query, Request } from '@nestjs/common';
import { LocalePolicyListQueryDto } from './dto/locale-policy-common.dto';
import { LocalePolicySubjectInForcePageDto } from './dto/locale-policy-subject.dto';
import {
  localePolicyActor,
  type LocalePolicyRequest,
} from './locale-policy-request';
import {
  LocalePolicyRead,
  LocalePolicySchoolRoutes,
} from './locale-policy-route.decorators';
import { LocalePolicySubjectService } from './locale-policy-subject.service';
import { ProjectedResponse } from '../common/validation/response-projection';

/**
 * BP-ACADEMIC-SUBJECT-001 / BP-GLOBAL-AC-006: the subject versions in force on
 * the school's calendar date. Its own controller because the versioned
 * subject controller already declares `:id`; the module lists this controller
 * first so `in-force` is never captured as an id.
 */
@Controller('academic/subject-versions')
@LocalePolicySchoolRoutes()
export class LocalePolicySubjectInForceController {
  constructor(private readonly subjects: LocalePolicySubjectService) {}

  @Get('in-force')
  @LocalePolicyRead(
    'LOCALE_SUBJECT_READ',
    "List the subject versions in force on the school's calendar date today (keyset, max 100)",
  )
  @ProjectedResponse(LocalePolicySubjectInForcePageDto)
  inForce(
    @Request() req: LocalePolicyRequest,
    @Query() query: LocalePolicyListQueryDto,
  ): Promise<LocalePolicySubjectInForcePageDto> {
    const { organization_id, limit, after } = query;
    return this.subjects.inForceToday(
      localePolicyActor(req),
      organization_id,
      limit,
      after,
    );
  }
}
