import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * Tenant-side plan-upgrade request creation. organization_id / requested_by may
 * be sent by the portal but are IGNORED by the service — tenant + requester are
 * always taken from the JWT. Only reason + requested_template_id/current_plan_id
 * are honoured from the body.
 */
export class CreateUpgradeRequestDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Requested plan template',
  })
  @IsOptional()
  @IsUUID()
  requested_template_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Current plan instance id',
  })
  @IsOptional()
  @IsUUID()
  current_plan_id?: string;

  @ApiPropertyOptional({ description: 'Why the tenant wants to upgrade' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}

/** Owner review of a pending plan-upgrade request. */
export class ReviewUpgradeRequestDto {
  @ApiProperty({ enum: ['approve', 'reject'] })
  @IsString()
  @IsIn(['approve', 'reject'])
  action!: 'approve' | 'reject';
}
