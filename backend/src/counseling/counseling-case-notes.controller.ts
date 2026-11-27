import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiCreatedResponse,
  ApiOkResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CounselingActor, counselingActor } from './counseling-actor';
import { CounselingCaseNotesService } from './counseling-case-notes.service';
import { CounselingDenialAuditFilter } from './counseling-denial-audit.filter';
import { CounselingIdempotencyGuard } from './counseling-idempotency.guard';
import {
  CounselingOperation,
  CounselingProfileGuard,
} from './counseling-profile.guard';
import {
  CaseNotePageDto,
  CaseNotePageQueryDto,
  CaseNoteVersionDto,
  CreateCaseNoteDto,
} from './dto/case-note.dto';

/**
 * Case notes are authorised by capability plus a current case assignment, never
 * by a role list, so the route declares @SkipRoles() (authentication still
 * required). The release profile admits no counseling operation (FR-009), so
 * the profile guard answers 404 before this handler runs.
 */
@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@Controller('counseling/cases/:caseId/notes')
@CounselingOperation('counseling.case-notes')
@UseGuards(SupabaseGuard, CounselingProfileGuard, RolesGuard)
@UseFilters(CounselingDenialAuditFilter)
export class CounselingCaseNotesController {
  constructor(private readonly service: CounselingCaseNotesService) {}

  @Post()
  @SkipRoles()
  @UseGuards(CounselingIdempotencyGuard)
  @Throttle({ long: { limit: 60, ttl: 60000 } })
  @ApiOperation({
    summary: 'Append a case note version (amendments add a version)',
  })
  @ApiParam({ name: 'caseId', format: 'uuid' })
  @ApiCreatedResponse({ type: CaseNoteVersionDto })
  appendNote(
    @Param('caseId', ParseUUIDPipe) caseId: string,
    @Body() dto: CreateCaseNoteDto,
    @Req() req: RoleScopedRequest,
  ): Promise<CaseNoteVersionDto> {
    const actor: CounselingActor = counselingActor(req);
    return this.service.appendNote(actor, caseId, dto);
  }

  @Get()
  @SkipRoles()
  @Throttle({ long: { limit: 120, ttl: 60000 } })
  @ApiOperation({ summary: 'List case note versions, newest first' })
  @ApiParam({ name: 'caseId', format: 'uuid' })
  @ApiOkResponse({ type: CaseNotePageDto })
  listNotes(
    @Param('caseId', ParseUUIDPipe) caseId: string,
    @Query() query: CaseNotePageQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<CaseNotePageDto> {
    const actor: CounselingActor = counselingActor(req);
    return this.service.listNotes(actor, caseId, query);
  }
}
