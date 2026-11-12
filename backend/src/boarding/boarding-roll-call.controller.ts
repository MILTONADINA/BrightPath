import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { BOARDING_WARDEN_DASHBOARD_ROLES } from './boarding-welfare.access';
import { BoardingApiController } from './boarding-api-controller.decorator';
import {
  OpenRollCallDto,
  SubmitRollCallDto,
} from './dto/boarding-roll-call.dto';
import {
  getRollCall,
  openRollCall,
  submitRollCall,
} from './boarding-roll-call.helper';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/** BP-BOARDING-ROLL-CALL-001: deliberate, versioned dormitory roll call. */
@BoardingApiController()
@Controller('boarding/roll-calls')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingRollCallController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  @Roles(...BOARDING_WARDEN_DASHBOARD_ROLES)
  @ApiOperation({
    summary:
      'Open the roll for a dormitory and day; every placed learner starts UNMARKED',
  })
  @ApiResponse({ status: 201, description: 'Roll call open' })
  open(@Body() data: OpenRollCallDto, @Req() req: BoardingRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return openRollCall(
      this.prisma,
      tenantId,
      boardingRequestScope(req),
      actorId,
      data,
    );
  }

  @Put(':id')
  @Roles(...BOARDING_WARDEN_DASHBOARD_ROLES)
  @ApiOperation({
    summary:
      'Submit marks against a roll version; a stale base version is STALE_ROSTER and both versions are kept',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Marks applied' })
  @ApiResponse({ status: 409, description: 'STALE_ROSTER or INTENT_CONFLICT' })
  submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: SubmitRollCallDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return submitRollCall(
      this.prisma,
      tenantId,
      boardingRequestScope(req),
      actorId,
      id,
      data,
    );
  }

  @Get(':id')
  @Roles(...BOARDING_WARDEN_DASHBOARD_ROLES)
  @ApiOperation({
    summary:
      'Current roll version, its entries, and every conflicting stale submission with author and time',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiQuery({ name: 'limit', required: false, description: '1 to 100' })
  @ApiQuery({
    name: 'after',
    required: false,
    description: 'Learner id cursor',
  })
  @ApiResponse({ status: 200, description: 'Roll call' })
  @ApiResponse({ status: 404, description: 'Roll call not in actor scope' })
  read(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('limit') limit: string | undefined,
    @Query('after') after: string | undefined,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return getRollCall(this.prisma, tenantId, boardingRequestScope(req), id, {
      limit: limit === undefined ? undefined : Number(limit),
      after,
    });
  }
}
