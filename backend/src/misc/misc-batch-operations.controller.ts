import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requestRoleScope, requestTenantId } from '../common/request-identity';
import { MiscBatchOperationsService } from './misc-batch-operations.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { BatchOperationsQueryDto } from './dto/misc-enrollment.dto';

export interface BatchOperationsRequest {
  user?: { sub?: string; tenant_id?: string };
  organizationScope?: ActorOrganizationScope;
}

@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
@Controller('enrollments/batch-operations')
@UseGuards(SupabaseGuard, RolesGuard)
export class MiscBatchOperationsController {
  constructor(private readonly service: MiscBatchOperationsService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({ summary: 'List bulk-enrollment batch operations' })
  list(
    @Query() query: BatchOperationsQueryDto,
    @Req() req: BatchOperationsRequest,
  ) {
    return this.service.list(
      requestTenantId(req),
      requestRoleScope(req),
      query,
    );
  }

  @Post(':operationId/cancel')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({ summary: 'Cancel a pending/processing batch operation' })
  @ApiParam({ name: 'operationId', format: 'uuid' })
  cancel(
    @Param('operationId', ParseUUIDPipe) operationId: string,
    @Req() req: BatchOperationsRequest,
  ) {
    return this.service.cancel(
      requestTenantId(req),
      requestRoleScope(req),
      operationId,
    );
  }
}
