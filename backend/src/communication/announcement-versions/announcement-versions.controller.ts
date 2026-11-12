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
  Request,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import {
  DurableProcessAdmissionGuard,
  DurableProcessOperation,
} from '../../common/durable-process/durable-process-admission.guard';
import { DurableMutation } from '../../common/durable-process/durable-mutation.decorator';
import {
  AnnouncementVersionsService,
  type AnnouncementActor,
} from './announcement-versions.service';
import {
  DurableProcessAnnouncementHistoryDto,
  DurableProcessAnnouncementHistoryQueryDto,
  DurableProcessAnnouncementLifecycleDto,
  DurableProcessAnnouncementVersionDto,
  DurableProcessCorrectAnnouncementDto,
  DurableProcessPublishAnnouncementDto,
} from './dto/announcement-versions.dto';

function actorOf(req: RoleScopedRequest): AnnouncementActor {
  return {
    id: requireActorId(req.user?.sub ?? req.user?.userId),
    tenantId: requireTenantId(req.user?.tenant_id),
    roles: req.userRoles ?? [],
    roleRows: req.authorizedRoleRows ?? [],
  };
}

/** Versioned announcements (BP-ANNOUNCEMENT-001). Disabled by LB-07-COMMS. */
@ApiTags('Announcements')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Missing capability' })
@ApiNotFoundResponse({ description: 'Operation disabled or announcement not found' })
@Controller('announcements')
@UseGuards(DurableProcessAdmissionGuard, SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
export class AnnouncementVersionsController {
  constructor(private readonly service: AnnouncementVersionsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Publish one ordinary announcement (idempotent on intent_id)' })
  @DurableMutation('announcement.publish')
  @ApiCreatedResponse({ type: DurableProcessAnnouncementVersionDto })
  @ApiConflictResponse({ description: 'Intent reused for a different announcement' })
  publish(
    @Body() dto: DurableProcessPublishAnnouncementDto,
    @Request() req: RoleScopedRequest,
  ): Promise<DurableProcessAnnouncementVersionDto> {
    return this.service.publish(dto, actorOf(req));
  }

  @Post(':id/corrections')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Correct an announcement as a new version' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @DurableMutation('announcement.correct')
  @ApiCreatedResponse({ type: DurableProcessAnnouncementVersionDto })
  @ApiConflictResponse({ description: 'Stale base version or withdrawn' })
  correct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DurableProcessCorrectAnnouncementDto,
    @Request() req: RoleScopedRequest,
  ): Promise<DurableProcessAnnouncementVersionDto> {
    return this.service.correct(id, dto, actorOf(req));
  }

  @Post(':id/withdraw')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Withdraw an announcement (new WITHDRAWAL version)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @DurableMutation('announcement.withdraw')
  @ApiOkResponse({ type: DurableProcessAnnouncementVersionDto })
  @ApiConflictResponse({ description: 'Stale base version or already withdrawn' })
  withdraw(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DurableProcessAnnouncementLifecycleDto,
    @Request() req: RoleScopedRequest,
  ): Promise<DurableProcessAnnouncementVersionDto> {
    return this.service.withdraw(id, dto, actorOf(req));
  }

  @Post(':id/republish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Republish a withdrawn announcement (new version)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @DurableMutation('announcement.republish')
  @ApiOkResponse({ type: DurableProcessAnnouncementVersionDto })
  @ApiConflictResponse({ description: 'Stale base version or not withdrawn' })
  republish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DurableProcessAnnouncementLifecycleDto,
    @Request() req: RoleScopedRequest,
  ): Promise<DurableProcessAnnouncementVersionDto> {
    return this.service.republish(id, dto, actorOf(req));
  }

  @Get(':id/versions')
  @DurableProcessOperation('announcement.history.read')
  @ApiOperation({ summary: 'Edit history of an announcement (newest first, max 100)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: DurableProcessAnnouncementHistoryDto })
  history(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: DurableProcessAnnouncementHistoryQueryDto,
    @Request() req: RoleScopedRequest,
  ): Promise<DurableProcessAnnouncementHistoryDto> {
    return this.service.history(id, query, actorOf(req));
  }
}
