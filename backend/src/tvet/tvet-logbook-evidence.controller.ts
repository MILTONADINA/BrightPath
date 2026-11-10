import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  AttachLogbookEvidenceDto,
  CorrectLogbookEntryDto,
} from './dto/logbook-evidence.dto';
import { ownerContext } from './tvet-attachments.helpers';
import { TvetLogbookEvidenceService } from './tvet-logbook-evidence.service';

type RoleAwareRequest = Request & {
  authorizedRoles?: string[];
  authorizedRoleRows?: Array<{ role: string; organization_id?: string | null }>;
};

/** feature-92 FR-008: quarantined evidence and superseding corrections. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetLogbookEvidenceController {
  constructor(private readonly evidence: TvetLogbookEvidenceService) {}

  @Post('logbook/:id/evidence')
  @Roles(UserRole.STUDENT)
  @ApiOperation({
    summary:
      'Attach a quarantined, purpose-bound photo or document to one exact log entry version (idempotent by intent_id; claims only)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: AttachLogbookEvidenceDto })
  attachEvidence(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AttachLogbookEvidenceDto,
    @Req() req: RoleAwareRequest,
  ) {
    return this.evidence.attachEvidence(
      id,
      ownerContext({
        user: req.user,
        userRoles: req.authorizedRoles ?? req.userRoles,
        authorizedRoleRows: req.authorizedRoleRows,
      }),
      dto,
    );
  }

  @Post('logbook/:id/correct')
  @Roles(UserRole.STUDENT)
  @ApiOperation({
    summary:
      'Correct a log entry by appending a superseding entry; the prior entry and its attestations are kept (idempotent by intent_id)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: CorrectLogbookEntryDto })
  correctEntry(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CorrectLogbookEntryDto,
    @Req() req: RoleAwareRequest,
  ) {
    return this.evidence.correct(
      id,
      ownerContext({
        user: req.user,
        userRoles: req.authorizedRoles ?? req.userRoles,
        authorizedRoleRows: req.authorizedRoleRows,
      }),
      dto,
    );
  }
}
