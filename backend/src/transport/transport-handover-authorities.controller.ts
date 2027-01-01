import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiConflictResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import {
  handoverActor,
  handoverReplay,
} from './transport-handover-lock.helper';
import {
  HandoverAuthorityDto,
  HandoverAuthorityPageDto,
  IssueHandoverAuthorityDto,
  ListHandoverAuthoritiesQueryDto,
  RevokeHandoverAuthorityDto,
} from './dto/transport-handover-authorities.dto';
import {
  HandoverLearnerPageDto,
  ListHandoverLearnersQueryDto,
} from './dto/transport-handover-learners.dto';
import { TransportHandoverLearnersService } from './transport-handover-learners.service';
import { TransportErrorResponseDto } from './dto/transport-error-response.dto';
import { TransportHandoverAuthoritiesService } from './transport-handover-authorities.service';
import { transportActorOf } from './transport-request-actor';

const CAPABILITY = 'transport.handover_authority.manage';
const schoolsOf = (req: RoleScopedRequest) =>
  req.organizationScope?.organizationIds ?? [];

/**
 * Feature 38 FR-015. No role is declared, so the role door refuses everyone
 * and only the stored named grant (with a second factor) admits.
 */
@ApiTags('Transport handover authorities')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ type: TransportErrorResponseDto })
@ApiForbiddenResponse({ type: TransportErrorResponseDto })
@ApiBadRequestResponse({ type: TransportErrorResponseDto })
@Controller('transport/handover-authorities')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportHandoverAuthoritiesController {
  constructor(
    private readonly service: TransportHandoverAuthoritiesService,
    private readonly learnerList: TransportHandoverLearnersService,
  ) {}

  @Get('learners')
  @AdmitsSchoolGrant(CAPABILITY)
  @ApiOperation({ summary: 'Learners the holder may issue an authority for' })
  @ApiOkResponse({ type: HandoverLearnerPageDto })
  learners(
    @Req() req: RoleScopedRequest,
    @Query() query: ListHandoverLearnersQueryDto,
  ) {
    return this.learnerList.list(transportActorOf(req), schoolsOf(req), query);
  }

  @Post()
  @ReplayedThrough(handoverReplay)
  @AdmitsSchoolGrant(CAPABILITY)
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Issue a dated handover authority (by intent_id)' })
  @ApiCreatedResponse({ type: HandoverAuthorityDto })
  @ApiNotFoundResponse({ type: TransportErrorResponseDto })
  @ApiConflictResponse({ type: TransportErrorResponseDto })
  issue(@Req() req: RoleScopedRequest, @Body() dto: IssueHandoverAuthorityDto) {
    return this.service.issue(handoverActor(req), schoolsOf(req), dto);
  }

  @Post(':id/revocation')
  @ReplayedThrough(handoverReplay)
  @HttpCode(200)
  @AdmitsSchoolGrant(CAPABILITY)
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Revoke a handover authority (history is kept)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: HandoverAuthorityDto })
  @ApiNotFoundResponse({ type: TransportErrorResponseDto })
  @ApiConflictResponse({ type: TransportErrorResponseDto })
  revoke(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RevokeHandoverAuthorityDto,
  ) {
    return this.service.revoke(handoverActor(req), schoolsOf(req), id, dto);
  }

  @Get()
  @AdmitsSchoolGrant(CAPABILITY)
  @ApiOperation({ summary: "One learner's handover authorities, newest first" })
  @ApiOkResponse({ type: HandoverAuthorityPageDto })
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: ListHandoverAuthoritiesQueryDto,
  ) {
    return this.service.list(transportActorOf(req), schoolsOf(req), query);
  }
}
