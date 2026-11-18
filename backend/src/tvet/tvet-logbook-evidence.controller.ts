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
import * as Contract from './tvet-placement-response-contract.helper';
import type * as TvetRes from './dto/tvet-placement-route-response.dto';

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
  @Contract.ApiTvetLogbookEvidenceCreated()
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: AttachLogbookEvidenceDto })
  attachEvidence(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AttachLogbookEvidenceDto,
    @Req() req: RoleAwareRequest,
  ): Promise<TvetRes.TvetLogbookEvidenceAttachmentResponseDto> {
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
  @Contract.ApiTvetLogbookCorrectionCreated()
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: CorrectLogbookEntryDto })
  correctEntry(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CorrectLogbookEntryDto,
    @Req() req: RoleAwareRequest,
  ): Promise<TvetRes.TvetLogbookCorrectedEntryResponseDto> {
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
