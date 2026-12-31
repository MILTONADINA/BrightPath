import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { SecuritySchoolScoped } from './security-school-selection.guard';
import {
  RequireSecurityCapability,
  SecurityOperationsCapabilityGuard,
} from './security-operations-capability.guard';
import { SecurityActorService } from './security-actor.service';
import { FacilityWorkOrdersService } from './facility-work-orders.service';
import {
  SecurityOpsCursorQueryDto,
  SecurityOpsWorkOrderAssignDto,
  SecurityOpsWorkOrderCompleteDto,
  SecurityOpsWorkOrderCreateDto,
} from './dto/security-operations.dto';
import {
  FacilityWorkOrderPage,
  FacilityWorkOrderView,
} from './dto/security-operations-response.dto';

/**
 * Facility work orders under facilities authority (US-33.4). No security
 * capability opens these routes and no security report grants maintenance
 * access (FR-001). Closing needs the type's evidence and never declares the
 * site safe (FR-002).
 */
@ApiTags('SecurityOps')
@ApiBearerAuth('supabase-jwt')
@Controller('security-ops/work-orders')
@SecuritySchoolScoped(SecurityOperationsCapabilityGuard)
export class FacilityWorkOrdersController {
  constructor(
    private readonly actors: SecurityActorService,
    private readonly orders: FacilityWorkOrdersService,
  ) {}

  @Post()
  @RequireSecurityCapability('facility.workorder.manage')
  @ApiOperation({
    summary: 'Create a facility work order (intent replay-safe)',
  })
  @ApiResponse({
    status: 201,
    type: FacilityWorkOrderView,
    description: 'Created or replayed',
  })
  @ApiResponse({
    status: 409,
    description: 'Type unconfigured or intent reused',
  })
  async create(
    @Body() dto: SecurityOpsWorkOrderCreateDto,
    @Request() req: ExpressRequest,
  ) {
    return this.orders.create(await this.actors.resolve(req.user), dto);
  }

  @Get()
  @RequireSecurityCapability(
    'facility.workorder.manage',
    'facility.workorder.complete',
  )
  @ApiOperation({ summary: "List work orders for the caller's school" })
  @ApiResponse({
    status: 200,
    type: FacilityWorkOrderPage,
    description: 'Keyset page (at most 100)',
  })
  async list(
    @Query() query: SecurityOpsCursorQueryDto,
    @Request() req: ExpressRequest,
  ) {
    return this.orders.list(await this.actors.resolve(req.user), query);
  }

  @Get(':id')
  @RequireSecurityCapability(
    'facility.workorder.manage',
    'facility.workorder.complete',
  )
  @ApiOperation({
    summary: 'One work order with its separate site-safety state',
  })
  @ApiResponse({ status: 404, description: 'Not found in your school' })
  @ApiResponse({ status: 200, type: FacilityWorkOrderView, description: 'OK' })
  async get(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: ExpressRequest,
  ) {
    return this.orders.get(await this.actors.resolve(req.user), id);
  }

  @Post(':id/assign')
  @HttpCode(200)
  @RequireSecurityCapability('facility.workorder.manage')
  @ApiOperation({
    summary: 'Assign a work order to a member of the same school',
  })
  @ApiResponse({
    status: 200,
    type: FacilityWorkOrderView,
    description: 'Assigned or replayed',
  })
  async assign(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SecurityOpsWorkOrderAssignDto,
    @Request() req: ExpressRequest,
  ) {
    return this.orders.assign(await this.actors.resolve(req.user), id, dto);
  }

  @Post(':id/complete')
  @HttpCode(200)
  @RequireSecurityCapability('facility.workorder.complete')
  @ApiOperation({ summary: 'Close a work order with its configured evidence' })
  @ApiResponse({
    status: 200,
    type: FacilityWorkOrderView,
    description: 'Completed or replayed',
  })
  @ApiResponse({
    status: 422,
    description: 'FACILITY.WORK_ORDER.EVIDENCE_REQUIRED',
  })
  async complete(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SecurityOpsWorkOrderCompleteDto,
    @Request() req: ExpressRequest,
  ) {
    return this.orders.complete(await this.actors.resolve(req.user), id, dto);
  }
}
