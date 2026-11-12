import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../auth/public.decorator';
import { RecruitmentPublicIntakeDisabledGuard } from './recruitment-public-intake-disabled.guard';
import {
  RecruitmentPublicRequisitionPageDto,
  RecruitmentPublicRequisitionsQueryDto,
} from './recruitment-public.dto';

/**
 * BPA-RECRUITMENT public applicant surface (US-32.2, applicant side). Routes
 * are relative to /api/v1. Release 1 has no applicant surface (O-32-1), so the
 * disabled-operation guard refuses every request before the handler, the
 * validation pipe or any domain read runs. The handler body is unreachable and
 * reads nothing.
 */
@ApiTags('Recruitment')
@Controller('recruitment/public')
@Public()
@UseGuards(RecruitmentPublicIntakeDisabledGuard)
export class RecruitmentPublicController {
  @Get('requisitions')
  @ApiOperation({
    summary:
      'List published, open requisitions for applicants (disabled in release 1: answers RELEASE.OPERATION.DISABLED)',
  })
  @ApiOkResponse({
    type: RecruitmentPublicRequisitionPageDto,
    description:
      'Shape served only once a recruitment profile admits public intake; release 1 never returns it.',
  })
  @ApiNotFoundResponse({
    description:
      'RELEASE.OPERATION.DISABLED: public recruitment is not admitted in this release (O-32-1, O-53-4)',
  })
  list(@Query() _query: RecruitmentPublicRequisitionsQueryDto): never {
    // Defence in depth: if the guard were ever removed, still refuse without a read.
    return new RecruitmentPublicIntakeDisabledGuard().canActivate() as never;
  }
}
