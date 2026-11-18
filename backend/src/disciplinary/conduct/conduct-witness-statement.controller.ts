import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { DISCIPLINE_READ_ROLES } from '../disciplinary-access';
import {
  ConductKeysetQueryDto,
  ConductWitnessStatementPageDto,
} from '../dto/conduct-case-list.dto';
import { ConductWitnessStatementService } from './conduct-witness-statement.service';
import { CONDUCT_READ_THROTTLE } from './conduct-throttle';

/**
 * FR-005 / US-60.3: purpose-partitioned witness statement read. General
 * incident access never discloses witness identities or statements.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@Controller('disciplinary/conduct')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductWitnessStatementController {
  constructor(private readonly witnesses: ConductWitnessStatementService) {}

  @Get('cases/:id/witness-statements')
  @Roles(...DISCIPLINE_READ_ROLES)
  @Throttle(CONDUCT_READ_THROTTLE)
  @ApiOperation({
    summary: 'Read witness statements under the exact witness purpose grant',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiOkResponse({ type: ConductWitnessStatementPageDto })
  @ApiForbiddenResponse({
    description: 'PURPOSE_NOT_GRANTED: no current witness purpose grant',
  })
  @ApiNotFoundResponse({ description: 'Case not found' })
  @ApiResponse({ status: 429, description: 'Conduct read throttle' })
  listWitnessStatements(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ConductKeysetQueryDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const principalId = requireActorId(req.user?.sub);
    return this.witnesses.listWitnessStatements(
      tenantId,
      principalId,
      id,
      query,
    );
  }
}
