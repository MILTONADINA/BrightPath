import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { TvetService } from './tvet.service';
import { TvetIndustryFacade } from './tvet-industry.facade';
import { routeOwnerContext } from './tvet-logbook-owner-context.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateLogbookEntryDto, UpdateLogbookEntryDto } from './dto/tvet.dto';
import { TVET_INSTRUCTOR_DASHBOARD_ROLES } from './tvet-dashboard-access';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * TVET Logbook Controller (split from TvetAttachmentsController)
 * Handles logbook entries and instructor endpoints.
 */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetLogbookController {
  constructor(
    private readonly tvetService: TvetService,
    private readonly industry: TvetIndustryFacade,
  ) {}

  // ========== LOGBOOK ==========
  @Post('attachments/:attachmentId/logbook')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Add a logbook entry for an attachment' })
  @ApiParam({ name: 'attachmentId', format: 'uuid' })
  addLogbookEntry(
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @Body() dto: CreateLogbookEntryDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.tvetService.addLogbookEntry(
      { ...dto, attachment_id: attachmentId, tenant_id: tenantId },
      routeOwnerContext(req),
    );
  }

  @Get('attachments/:attachmentId/logbook')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get logbook entries for an attachment' })
  @ApiParam({ name: 'attachmentId', format: 'uuid' })
  findLogbookEntries(
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @Req() req: Request,
  ) {
    return this.tvetService.findLogbookEntries(
      attachmentId,
      routeOwnerContext(req),
    );
  }

  @Patch('logbook/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Update a logbook entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateLogbookEntry(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLogbookEntryDto,
    @Req() req: Request,
  ) {
    return this.tvetService.updateLogbookEntry(id, dto, routeOwnerContext(req));
  }

  @Post('logbook/:id/approve')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Approve a logbook entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  approveLogbookEntry(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.tvetService.approveLogbookEntry(
      id,
      requireActorId(req.user?.sub),
      routeOwnerContext(req),
    );
  }

  @Get('instructor/units')
  @Roles(...TVET_INSTRUCTOR_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'Get units assigned to the current instructor' })
  getInstructorUnits(@Req() req: Request) {
    return this.industry.getInstructorAssignedUnits(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Get('instructor/pending-assessments')
  @Roles(...TVET_INSTRUCTOR_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'Get pending assessment count for instructor' })
  getPendingAssessmentsCount(@Req() req: Request) {
    return this.industry.getPendingAssessmentsCount(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Get('instructor/trainee-count')
  @Roles(...TVET_INSTRUCTOR_DASHBOARD_ROLES)
  @ApiOperation({ summary: 'Get trainee count for instructor' })
  getInstructorTraineeCount(@Req() req: Request) {
    return this.industry.getInstructorTraineeCount(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Get('logbooks/pending-count')
  @Roles(...TVET_INSTRUCTOR_DASHBOARD_ROLES, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get count of logbooks pending approval' })
  getPendingLogbooksCount(@Req() req: Request) {
    const authorized = (req as Request & { authorizedRoles?: string[] })
      .authorizedRoles;
    const instructorOnly =
      authorized?.includes(UserRole.INSTRUCTOR) &&
      !authorized.some((role) => role !== UserRole.INSTRUCTOR);
    return this.industry.getPendingLogbooksCount(
      requireTenantId(req.user?.tenant_id),
      instructorOnly ? requireActorId(req.user?.sub) : undefined,
    );
  }
}
