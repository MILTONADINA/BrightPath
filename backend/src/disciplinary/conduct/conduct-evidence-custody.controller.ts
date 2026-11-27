import {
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
  AppendCustodyDto,
  DisclosureQueryDto,
  RegisterEvidenceDto,
} from '../dto/conduct-evidence.dto';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { ConductEvidenceCustodyService } from './conduct-evidence-custody.service';
import { ConductEvidenceChainService } from './conduct-evidence-chain.service';
import { ConductEvidenceDisclosureService } from './conduct-evidence-disclosure.service';
import * as T from './conduct-throttle';

/**
 * FR-005: evidence is a typed reference with an append-only custody chain.
 * Protected disclosure needs the protected_evidence purpose grant; a role
 * (school admin, group root, guardian) grants nothing.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductEvidenceCustodyController {
  constructor(
    private readonly evidence: ConductEvidenceCustodyService,
    private readonly chain: ConductEvidenceChainService,
    private readonly disclosure: ConductEvidenceDisclosureService,
  ) {}

  @Post('incidents/:id/evidence')
  @Throttle(T.CONDUCT_MUTATION_THROTTLE)
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({
    summary: 'Register an evidence reference with its ingested custody event',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Evidence registered or replayed' })
  @ApiResponse({ status: 404, description: 'Incident not found' })
  @ApiResponse({ status: 409, description: 'intent reused' })
  register(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RegisterEvidenceDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.evidence.register(tenantId, actorId, id, dto);
  }

  @Post('evidence/:id/custody')
  @Throttle(T.CONDUCT_MUTATION_THROTTLE)
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({
    summary: 'Append a custody change (quarantine, release or correction)',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 201,
    description: 'Custody event appended or replayed',
  })
  @ApiResponse({ status: 404, description: 'Evidence not found' })
  @ApiResponse({
    status: 409,
    description: 'intent reused for another request or concurrent append',
  })
  @ApiResponse({ status: 422, description: 'Custody chain is broken' })
  appendCustody(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AppendCustodyDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.chain.appendCustody(tenantId, actorId, id, dto);
  }

  @Get('evidence/:id/custody')
  @Throttle(T.CONDUCT_READ_THROTTLE)
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({ summary: 'Read the custody chain and its verification' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Chain, chain_ok, broken_at' })
  @ApiResponse({ status: 404, description: 'Evidence not found' })
  custody(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.chain.readCustody(tenantId, actorId, id);
  }

  @Get('evidence/:id/disclosure')
  @Throttle(T.CONDUCT_READ_THROTTLE)
  @Roles(...DISCIPLINE_READ_ROLES)
  @ApiOperation({
    summary: 'Disclose protected evidence to a holder of the purpose grant',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Disclosed at the digest' })
  @ApiResponse({
    status: 403,
    description: 'PURPOSE_NOT_GRANTED: no current protected_evidence grant',
  })
  @ApiResponse({
    status: 422,
    description:
      'DISCLOSURE_DENIED, CUSTODY_BROKEN: quarantined, broken or mismatched',
  })
  disclose(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: DisclosureQueryDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.disclosure.disclose(tenantId, actorId, id, query.digest);
  }
}
