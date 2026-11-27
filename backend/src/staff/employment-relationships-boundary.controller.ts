import {
  Body,
  Controller,
  Delete,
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
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  EMPLOYMENT_CAPABILITIES,
  EMPLOYMENT_OPERATIONS,
} from '../common/capabilities/employment-relationships.capabilities';
import {
  EmploymentAdmissionGuard,
  EmploymentCapabilityGuard,
  EmploymentOperation,
  PARTITION_CAPABILITY,
} from './employment-relationships-capability.guard';
import { EmploymentRelationshipsReadService } from './employment-relationships-read.service';
import { EmploymentRelationshipsExitService } from './employment-relationships-exit.service';
import { EmploymentRelationshipsLinkageService } from './employment-relationships-linkage.service';
import * as dtos from './dto/employment-relationships.dto';
import * as doc from './employment-relationships-boundary.controller.swagger';
import * as routes from './employment-relationships-boundary.controller.routes';

/**
 * feature-17 boundary operations: one-partition staff data reads
 * (BP-EMPLOYMENT-DATA-PURPOSE-001), scheduled exits
 * (BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001) and verified linkages
 * (BP-EMPLOYMENT-IDENTITY-LINK-001). Disabled in every profile; there is no
 * payroll route (BP-BLUEPRINT-0216-001).
 */
@ApiTags('HR Employment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse(doc.CLASS_UNAUTHORIZED)
@ApiForbiddenResponse(doc.CLASS_FORBIDDEN)
@ApiNotFoundResponse(doc.CLASS_NOT_FOUND)
@Controller('hr')
@UseGuards(
  EmploymentAdmissionGuard,
  SupabaseGuard,
  RolesGuard,
  EmploymentCapabilityGuard,
)
@Roles(UserRole.ADMIN)
export class EmploymentRelationshipsBoundaryController {
  constructor(
    private readonly reads: EmploymentRelationshipsReadService,
    private readonly exits: EmploymentRelationshipsExitService,
    private readonly linkages: EmploymentRelationshipsLinkageService,
  ) {}

  @Get('staff/:id/partitions/:partition')
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.PARTITION_READ,
    PARTITION_CAPABILITY,
  )
  @ApiOperation(doc.READ_PARTITION_OPERATION)
  @ApiResponse(doc.READ_PARTITION_200)
  readPartition(
    @Param() params: dtos.EmploymentRelationshipsPartitionParamsDto,
    @Query() query: dtos.EmploymentRelationshipsPartitionQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return routes.readPartition(this.reads, params, query, req);
  }

  @Post('employments/:id/exit')
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.EXIT_SCHEDULE,
    EMPLOYMENT_CAPABILITIES.EXIT_SCHEDULE,
  )
  @ApiOperation(doc.SCHEDULE_EXIT_OPERATION)
  @ApiResponse(doc.SCHEDULE_EXIT_201)
  @ApiResponse(doc.SCHEDULE_EXIT_409)
  scheduleExit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: dtos.EmploymentRelationshipsExitDto,
    @Req() req: RoleScopedRequest,
  ) {
    return routes.scheduleExit(this.exits, id, dto, req);
  }

  @Delete('employments/:id/exit')
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.EXIT_CANCEL,
    EMPLOYMENT_CAPABILITIES.EXIT_SCHEDULE,
  )
  @ApiOperation(doc.CANCEL_EXIT_OPERATION)
  @ApiResponse(doc.CANCEL_EXIT_200)
  @ApiResponse(doc.CANCEL_EXIT_409)
  cancelExit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: dtos.EmploymentRelationshipsCancelExitDto,
    @Req() req: RoleScopedRequest,
  ) {
    return routes.cancelExit(this.exits, id, dto, req);
  }

  @Post('linkages')
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.LINKAGE_RECORD,
    EMPLOYMENT_CAPABILITIES.LINKAGE_VERIFY,
  )
  @ApiOperation(doc.RECORD_LINKAGE_OPERATION)
  @ApiResponse(doc.RECORD_LINKAGE_201)
  @ApiResponse(doc.RECORD_LINKAGE_422)
  recordLinkage(
    @Body() dto: dtos.EmploymentRelationshipsLinkageDto,
    @Req() req: RoleScopedRequest,
  ) {
    return routes.recordLinkage(this.linkages, dto, req);
  }
}
