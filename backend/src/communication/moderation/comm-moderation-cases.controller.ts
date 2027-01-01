import {
  Controller,
  Get,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  CommModerationCaseListQueryDto,
  CommModerationCaseListResponseDto,
} from './comm-moderation-case-list.dto';
import { CommModerationCaseListService } from './comm-moderation-case-list.service';
import { ModerationActingSchoolInterceptor } from './comm-moderation-acting-school.interceptor';
import { moderationCaller } from './comm-moderation-caller.helper';

/**
 * features/feature-09 FR-011 (BP-COMMS-MODERATION-TRIAGE-001) and US-09.2. The
 * moderation case list: keyset page (default 25, max 100) of the minimum projection,
 * behind communication.moderation.triage with every conflicted case excluded, holding
 * only cases of schools where the caller holds that grant (FR-024.b).
 * Moderation rate limit 60/min (provisional planning value from the spec).
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiBadRequestResponse({ description: 'Validation failed or invalid cursor' })
@Controller('communication/moderation/cases')
@UseGuards(SupabaseGuard)
@UseInterceptors(ModerationActingSchoolInterceptor)
@Throttle({ long: { ttl: 60000, limit: 60 } })
export class CommModerationCasesController {
  constructor(private readonly cases: CommModerationCaseListService) {}

  @Get()
  @ApiOperation({
    summary:
      'List moderation cases the caller may triage (minimum projection, conflicts excluded)',
  })
  @ApiOkResponse({ type: CommModerationCaseListResponseDto })
  list(
    @Query() query: CommModerationCaseListQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommModerationCaseListResponseDto> {
    const { tenantId, actorId } = moderationCaller(req);
    return this.cases.list(tenantId, actorId, query);
  }
}
