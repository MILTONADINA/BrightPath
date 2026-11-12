import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { BOARDING_WARDEN_DASHBOARD_ROLES } from './boarding-welfare.access';
import { BoardingApiController } from './boarding-api-controller.decorator';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { listReconciliationItems } from './boarding-reconciliation-items.helper';
import { resolveReconciliationItem } from './boarding-reconciliation-resolve.helper';
import {
  BoardingReconciliationItemsPageDto,
  BoardingReconciliationItemsQueryDto,
} from './dto/reconciliation-item.dto';
import {
  BoardingReconciliationResolutionFactDto,
  BoardingResolveReconciliationDto,
} from './dto/resolve-reconciliation.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * Human reconciliation of uncertain occupancy, out-of-order transitions and
 * overdue or discrepant returns (BP-BOARDING-OCCUPANCY-001,
 * BP-BOARDING-RETURN-001). The role list only resolves the actor's school
 * scope; dormitory grants decide every read and write (deny by default).
 */
@BoardingApiController()
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingReconciliationItemsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('reconciliation-items')
  @Roles(...BOARDING_WARDEN_DASHBOARD_ROLES)
  @ApiOperation({
    summary:
      'Open reconciliation items for the dormitories the caller holds an occupancy or welfare-read grant for; both sides of each item and the closed resolution options; keyset cursor, default 25, at most 100',
  })
  @ApiOkResponse({
    description:
      'Reconciliation page (data, meta.nextCursor). A page may hold fewer than limit items, even none, while meta.hasMore is true: keep following meta.nextCursor until it is null.',
    type: BoardingReconciliationItemsPageDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid limit or pagination cursor' })
  @ApiNotFoundResponse({
    description: 'dormitory_id is not one of the caller assignments',
  })
  listItems(
    @Query() query: BoardingReconciliationItemsQueryDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return listReconciliationItems(
      this.prisma,
      tenantId,
      actorId,
      query,
      boardingRequestScope(req),
    );
  }

  @Post('reconciliation-items/:id/resolve')
  @HttpCode(200)
  @Roles(...BOARDING_WARDEN_DASHBOARD_ROLES)
  @ApiOperation({
    summary:
      'Append a resolution fact (closed set) to one item; requires BOARDING_OCCUPANCY for the dormitory and not having recorded either side; never edits observations and closes no incident, health or leave workflow (idempotent by intent_id)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'Shared idempotency key (SECURITY_SPEC 1.5)',
  })
  @ApiOkResponse({
    description: 'Resolution fact recorded or replayed',
    type: BoardingReconciliationResolutionFactDto,
  })
  @ApiNotFoundResponse({
    description: 'Item not found in the caller scope or without the grant',
  })
  @ApiForbiddenResponse({
    description:
      'BOARDING.RECONCILIATION.CONFLICTED_RESOLVER: the caller recorded a side of the item',
  })
  @ApiConflictResponse({
    description:
      'BOARDING.RECONCILIATION.STALE_VERSION, BOARDING.RECONCILIATION.ALREADY_RESOLVED or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  resolveItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: BoardingResolveReconciliationDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return resolveReconciliationItem(
      this.prisma,
      tenantId,
      actorId,
      id,
      data,
      boardingRequestScope(req),
    );
  }
}
