import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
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
  ConductCasePageDto,
  ConductKeysetQueryDto,
} from '../dto/conduct-case-list.dto';
import { ConductCaseListService } from './conduct-case-list.service';
import { CONDUCT_READ_THROTTLE } from './conduct-throttle';

/**
 * FR-008 / US-60.3: the staff conduct case list. Roles only admit the route;
 * the rows and the partitions named on them come from exact current purpose
 * grants held by the caller in each school leaf.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'No discipline role in any school' })
@Controller('disciplinary/conduct')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductCaseListController {
  constructor(private readonly cases: ConductCaseListService) {}

  @Get('cases')
  @Roles(...DISCIPLINE_READ_ROLES)
  @Throttle(CONDUCT_READ_THROTTLE)
  @ApiOperation({
    summary: 'List conduct cases in school leaves the caller holds grants for',
  })
  @ApiOkResponse({ type: ConductCasePageDto })
  @ApiResponse({ status: 400, description: 'Invalid cursor or limit' })
  @ApiResponse({ status: 429, description: 'Conduct read throttle' })
  listCases(@Query() query: ConductKeysetQueryDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const principalId = requireActorId(req.user?.sub);
    return this.cases.listCases(tenantId, principalId, query);
  }
}
