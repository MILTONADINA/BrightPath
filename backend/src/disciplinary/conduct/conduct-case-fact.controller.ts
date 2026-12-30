import {
  BadRequestException,
  Body,
  Controller,
  Get,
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
import {
  DISCIPLINE_MANAGE_ROLES,
  DISCIPLINE_READ_ROLES,
} from '../disciplinary-access';
import {
  CASE_FACT_KINDS,
  ConductCaseFactListQueryDto,
  CreateCaseFactDto,
} from '../dto/conduct-case-fact.dto';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { ConductCaseFactService } from './conduct-case-fact.service';
import {
  CONDUCT_MUTATION_THROTTLE,
  CONDUCT_READ_THROTTLE,
} from './conduct-throttle';
import {
  ConductCaseFactRecordView,
  ConductCaseFactView,
} from '../dto/conduct-response.dto';

/**
 * FR-003: records and lists independently versioned case facts (protective
 * measure, investigation, allegation, finding, sanction, appeal, correction,
 * restoration) against an incident. No route writes a case status.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductCaseFactController {
  constructor(private readonly facts: ConductCaseFactService) {}

  @Post('incidents/:id/facts')
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({ summary: 'Record a versioned case fact for an incident' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: ConductCaseFactRecordView,
    description: 'Fact recorded or replayed',
  })
  @ApiResponse({ status: 404, description: 'Incident not found' })
  @ApiResponse({ status: 409, description: 'intent reused or version race' })
  recordFact(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateCaseFactDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.facts.recordFact(tenantId, actorId, id, dto);
  }

  @Get('incidents/:id/facts')
  @Throttle(CONDUCT_READ_THROTTLE)
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({ summary: 'List one kind of case fact, newest version first' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: ConductCaseFactView,
    isArray: true,
    description: 'Facts of the requested kind',
  })
  @ApiResponse({ status: 404, description: 'Incident not found' })
  listFacts(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ConductCaseFactListQueryDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    if (!(CASE_FACT_KINDS as readonly string[]).includes(query.fact_kind)) {
      throw new BadRequestException('fact_kind is not a known case fact kind');
    }
    return this.facts.listFacts(
      tenantId,
      actorId,
      id,
      query.fact_kind,
      query.limit ?? 50,
    );
  }
}
