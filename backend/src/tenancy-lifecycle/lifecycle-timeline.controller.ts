import { requestGrantPrincipalId } from '../common/request-identity';
import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';
import { LifecycleTimelineService } from './lifecycle-timeline.service';

export class TenancyLifecycleTimelineQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Opaque keyset cursor from next_cursor' })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  cursor?: string;
}

export class TenancyLifecycleTimelineEntryDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({
    enum: [
      'restriction',
      'suspension',
      'cancellation',
      'subscription_terms',
      'trial',
    ],
  })
  source!: string;
  @ApiProperty({ format: 'uuid' }) subject_id!: string;
  @ApiProperty() transition!: string;
  @ApiProperty({ format: 'date-time' }) occurred_at!: Date;
  @ApiPropertyOptional({ format: 'date-time', nullable: true, type: String })
  effective_at!: Date | null;
  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  actor_id!: string | null;
  @ApiPropertyOptional({ nullable: true, type: String }) reason!: string | null;
}

export class TenancyLifecycleTimelinePageDto {
  @ApiProperty({ type: [TenancyLifecycleTimelineEntryDto] })
  items!: TenancyLifecycleTimelineEntryDto[];
  @ApiPropertyOptional({ nullable: true, type: String }) next_cursor!:
    string | null;
}

/**
 * US-36.3 operator read (feature 36): the tenant lifecycle timeline. Read-only
 * control-plane facts, grant-checked with `tenant.lifecycle.read` (deny by
 * default under OWNER-GRANT-001); no school content.
 */
@ApiTags('Tenancy Lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'LIFECYCLE.OPERATION.NOT_GRANTED' })
@ApiNotFoundResponse({ description: 'Tenant not found' })
@Controller('platform/tenants/:tenantId/lifecycle')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class LifecycleTimelineController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly timeline: LifecycleTimelineService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Tenant lifecycle timeline, keyset-paged (<= 100)' })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiOkResponse({ type: TenancyLifecycleTimelinePageDto })
  async list(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() query: TenancyLifecycleTimelineQueryDto,
    @Req() req: Request,
  ) {
    await this.authority.assertGranted(
      requestGrantPrincipalId(req),
      'tenant.lifecycle.read',
    );
    return this.timeline.page(tenantId, query.limit ?? 25, query.cursor);
  }
}
