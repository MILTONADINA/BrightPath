import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../../common/request-identity';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { BulkNoticeService } from './bulk-notice.service';
import {
  BulkNoticeAudiencePageDto,
  BulkNoticeDto,
  BulkNoticePageDto,
  BulkNoticePageQueryDto,
  CreateBulkNoticeDto,
  DecideBulkNoticeDto,
} from './dto/bulk-notice.dto';

const DRAFTS = 'communication.message.send';
const APPROVES = 'communication.dispatch';

function actorOf(req: RoleScopedRequest) {
  return {
    tenantId: requestTenantId(req),
    actorId: requestGrantPrincipalId(req),
    schools: req.organizationScope?.organizationIds ?? [],
  };
}

/**
 * features/feature-09 FR-029/FR-030. No route declares `@Roles`, so the role door
 * always refuses and only a stored school grant admits.
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('communication/bulk-notices')
@UseGuards(SupabaseGuard, RolesGuard)
export class BulkNoticeController {
  constructor(private readonly notices: BulkNoticeService) {}

  @Get('audiences')
  @AdmitsSchoolGrant(DRAFTS)
  @ApiOperation({ summary: 'List the stored classes a notice can address' })
  @ProjectedResponse(BulkNoticeAudiencePageDto)
  audiences(
    @Req() req: RoleScopedRequest,
    @Query() query: BulkNoticePageQueryDto,
  ) {
    return this.notices.audiences(actorOf(req), query);
  }

  @Get()
  @AdmitsSchoolGrant(DRAFTS)
  @ApiOperation({ summary: 'List the bulk notices the caller drafted' })
  @ProjectedResponse(BulkNoticePageDto)
  listOwn(
    @Req() req: RoleScopedRequest,
    @Query() query: BulkNoticePageQueryDto,
  ) {
    return this.notices.list(actorOf(req), query, true);
  }

  @Get('approvals')
  @AdmitsSchoolGrant(APPROVES)
  @ApiOperation({ summary: 'List the bulk notices waiting for a decision' })
  @ProjectedResponse(BulkNoticePageDto)
  listPending(
    @Req() req: RoleScopedRequest,
    @Query() query: BulkNoticePageQueryDto,
  ) {
    return this.notices.list(actorOf(req), query, false);
  }

  @Post()
  @AdmitsSchoolGrant(DRAFTS)
  @ApiOperation({ summary: 'Draft a bulk notice for approval' })
  @ProjectedResponse(BulkNoticeDto, { created: true })
  draft(@Req() req: RoleScopedRequest, @Body() dto: CreateBulkNoticeDto) {
    return this.notices.draft(actorOf(req), dto);
  }

  @Post(':id/decision')
  @HttpCode(HttpStatus.OK)
  @AdmitsSchoolGrant(APPROVES)
  @ApiOperation({
    summary: 'Approve or reject a bulk notice as a second person (test send)',
  })
  @ProjectedResponse(BulkNoticeDto)
  decide(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecideBulkNoticeDto,
  ) {
    return this.notices.decide({
      ...actorOf(req),
      noticeId: id,
      decision: dto.decision,
    });
  }
}
