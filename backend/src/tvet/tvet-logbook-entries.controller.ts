import {
  Controller,
  Post,
  Body,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { TvetLogbookEntriesService } from './tvet-logbook-entries.service';
import { ownerContext } from './tvet-attachments.helpers';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateLogbookEntriesDto } from './dto/tvet.dto';

type RoleAwareRequest = Request & {
  authorizedRoles?: string[];
  authorizedRoleRows?: Array<{
    role: string;
    organization_id?: string | null;
  }>;
};

/**
 * TvetLogbookEntriesController — flat /tvet/logbook-entries route used by the
 * portal's AttachmentLogbooks page (attachment id travels in the body).
 * Distinct from the nested /tvet/attachments/:id/logbook routes on
 * TvetLogbookController; split out to keep that controller under its limit.
 */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetLogbookEntriesController {
  constructor(private readonly logbook: TvetLogbookEntriesService) {}

  @Post('logbook-entries')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a logbook entry (attachment id in body)' })
  @ApiResponse({ status: 201, description: 'Logbook entry created' })
  @ApiResponse({ status: 404, description: 'Attachment not found for tenant' })
  createLogbookEntry(
    @Body() dto: CreateLogbookEntriesDto,
    @Req() req: RoleAwareRequest,
  ) {
    // RolesGuard may admit STUDENT while the caller also carries an unrelated
    // staff-tier role. Ownership decisions must use only roles that authorized
    // this route, or that unrelated role disables the student self-check.
    return this.logbook.createLogbookEntry(
      ownerContext({
        user: req.user,
        userRoles: req.authorizedRoles ?? req.userRoles,
        authorizedRoleRows: req.authorizedRoleRows,
      }),
      dto,
    );
  }
}
