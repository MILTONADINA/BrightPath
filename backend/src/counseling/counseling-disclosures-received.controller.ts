import {
  Controller,
  Get,
  Query,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiOkResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CounselingActor, counselingActor } from './counseling-actor';
import { CounselingDenialAuditFilter } from './counseling-denial-audit.filter';
import { CounselingDisclosureService } from './counseling-disclosure.service';
import {
  CounselingOperation,
  CounselingProfileGuard,
} from './counseling-profile.guard';
import {
  ReceivedDisclosurePageDto,
  ReceivedDisclosureQueryDto,
} from './dto/disclosure.dto';

/**
 * The recipient's read of approved disclosures addressed to them (FR-003).
 * Authority is the receive capability plus being the named recipient principal;
 * never a role list. The release profile admits no counseling operation
 * (FR-009), so the profile guard answers 404 before a handler runs.
 */
@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@Controller('counseling/disclosures')
@CounselingOperation('counseling.disclosures-received')
@UseGuards(SupabaseGuard, CounselingProfileGuard, RolesGuard)
@UseFilters(CounselingDenialAuditFilter)
export class CounselingDisclosuresReceivedController {
  constructor(private readonly service: CounselingDisclosureService) {}

  @Get('received')
  @SkipRoles()
  @Throttle({ long: { limit: 120, ttl: 60000 } })
  @ApiOperation({
    summary:
      'List approved disclosures addressed to me (recorded elements only)',
  })
  @ApiOkResponse({ type: ReceivedDisclosurePageDto })
  listReceived(
    @Query() query: ReceivedDisclosureQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<ReceivedDisclosurePageDto> {
    const actor: CounselingActor = counselingActor(req);
    return this.service.listReceived(actor, query);
  }
}
