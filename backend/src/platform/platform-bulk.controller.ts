import {
  Controller,
  Post,
  Body,
  Req,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PlatformBulkService } from './platform-bulk.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  BulkEmailDto,
  BulkPlanDto,
  BulkFeatureDto,
} from './dto/bulk-operations.dto';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/bulk')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformBulkController {
  constructor(private readonly bulkService: PlatformBulkService) {}

  @Post('email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mass-email the admins of the selected tenants' })
  @Roles(UserRole.PLATFORM_ADMIN)
  sendBulkEmail(@Req() req: Request, @Body() dto: BulkEmailDto) {
    return this.bulkService.sendBulkEmail(
      dto.tenantIds,
      dto.subject,
      dto.body,
      requireActorId(req.user?.sub),
    );
  }

  @Post('plan')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk-change subscription tier for tenants' })
  @Roles(UserRole.PLATFORM_ADMIN)
  upgradePlan(@Body() dto: BulkPlanDto) {
    return this.bulkService.upgradePlan(dto.tenantIds, dto.tier);
  }

  @Post('feature')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk feature-flag rollout for tenants' })
  @Roles(UserRole.PLATFORM_ADMIN)
  rolloutFeature(@Body() dto: BulkFeatureDto) {
    return this.bulkService.rolloutFeature(
      dto.tenantIds,
      dto.feature,
      dto.enabled,
    );
  }
}
