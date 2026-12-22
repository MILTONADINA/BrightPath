import {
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
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { DurableMutation } from '../../common/durable-process/durable-mutation.decorator';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { commLifecycleActor } from '../audiences/comm-lifecycle.helper';
import { CommQuietHoursDraftService } from './comm-quiet-hours-draft.service';
import { CommQuietHoursReadService } from './comm-quiet-hours-read.service';
import { CommQuietHoursSignService } from './comm-quiet-hours-sign.service';
import {
  CommQuietHoursDraftPageDto,
  CommQuietHoursDraftResponseDto,
  CommQuietHoursListQueryDto,
  CommQuietHoursPolicyPageDto,
  CommQuietHoursPolicyResponseDto,
  DraftCommQuietHoursDto,
  SignCommQuietHoursDto,
} from './dto/comm-quiet-hours-policy.dto';

/**
 * features/feature-09 quiet-hours lifecycle. No route carries a release
 * operation, so a release runtime refuses all of them until the catalogue
 * admits them.
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'COMM_CAPABILITY_NOT_GRANTED, COMM_APPROVER_REQUIRED_INVITE_AND_NAME or COMM_SELF_APPROVAL_REFUSED',
})
@Controller('communication/quiet-hours-policies')
@UseGuards(SupabaseGuard)
export class CommQuietHoursPolicyController {
  constructor(
    private readonly drafts: CommQuietHoursDraftService,
    private readonly signer: CommQuietHoursSignService,
    private readonly reads: CommQuietHoursReadService,
  ) {}

  @Post('drafts')
  @DurableMutation('communication.quiet_hours.draft')
  @Throttle({ long: { ttl: 60000, limit: 30 } })
  @ProjectedResponse(CommQuietHoursDraftResponseDto)
  @ApiOperation({ summary: "Draft a school's quiet-hours policy" })
  @ApiCreatedResponse({ type: CommQuietHoursDraftResponseDto })
  draft(
    @Body() dto: DraftCommQuietHoursDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommQuietHoursDraftResponseDto> {
    return this.drafts.draft(commLifecycleActor(req), dto);
  }

  @Post('drafts/:id/sign')
  @DurableMutation('communication.quiet_hours.sign')
  @Throttle({ long: { ttl: 60000, limit: 30 } })
  @ProjectedResponse(CommQuietHoursPolicyResponseDto)
  @ApiOperation({
    summary: 'Sign a draft as a school-named approver who did not draft it',
  })
  @ApiCreatedResponse({ type: CommQuietHoursPolicyResponseDto })
  sign(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SignCommQuietHoursDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommQuietHoursPolicyResponseDto> {
    return this.signer.sign(commLifecycleActor(req), id, dto);
  }

  @Get('drafts')
  @ProjectedResponse(CommQuietHoursDraftPageDto)
  @ApiOperation({ summary: "List a school's quiet-hours drafts" })
  @ApiOkResponse({ type: CommQuietHoursDraftPageDto })
  listDrafts(
    @Query() query: CommQuietHoursListQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommQuietHoursDraftPageDto> {
    return this.reads.listDrafts(commLifecycleActor(req), query);
  }

  @Get()
  @ProjectedResponse(CommQuietHoursPolicyPageDto)
  @ApiOperation({ summary: "List a school's signed quiet-hours versions" })
  @ApiOkResponse({ type: CommQuietHoursPolicyPageDto })
  listSigned(
    @Query() query: CommQuietHoursListQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommQuietHoursPolicyPageDto> {
    return this.reads.listSigned(commLifecycleActor(req), query);
  }
}
