import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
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
import { CurrentUser } from '../auth/current-user.decorator';
import { MiscBatchOperationsService } from './misc-batch-operations.service';
import {
  BatchOperationsQueryDto,
  CreateBatchOperationDto,
} from './dto/misc-enrollment.dto';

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
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.list(user.sub, query);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({ summary: 'Create a bulk-enrollment batch operation' })
  create(
    @Body() dto: CreateBatchOperationDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.create(user.sub, dto);
  }

  @Post(':operationId/cancel')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL)
  @ApiOperation({ summary: 'Cancel a pending/processing batch operation' })
  @ApiParam({ name: 'operationId', format: 'uuid' })
  cancel(
    @Param('operationId', ParseUUIDPipe) operationId: string,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.cancel(user.sub, operationId);
  }
}
