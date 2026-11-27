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
import { AttestLogbookEntryDto } from './dto/logbook-attest.dto';
import { ownerContext } from './tvet-attachments.helpers';
import { TvetLogbookAttestService } from './tvet-logbook-attest.service';
import * as Contract from './tvet-placement-response-contract.helper';
import type * as TvetRes from './dto/tvet-placement-route-response.dto';

type RoleAwareRequest = Request & {
  authorizedRoles?: string[];
  authorizedRoleRows?: Array<{ role: string; organization_id?: string | null }>;
};

/** feature-92 FR-007: attributable attestation of one exact log entry version. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetLogbookAttestController {
  constructor(private readonly attest: TvetLogbookAttestService) {}

  @Post('logbook/:id/attest')
  @Roles(UserRole.STUDENT)
  @Contract.ApiTvetLearnerAttestationCreated()
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: AttestLogbookEntryDto })
  attestEntry(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AttestLogbookEntryDto,
    @Req() req: RoleAwareRequest,
  ): Promise<TvetRes.TvetLogbookAttestationResponseDto> {
    return this.attest.attest(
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
