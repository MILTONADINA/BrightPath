import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SetTenantOverrideDto {
  @ApiPropertyOptional({
    description: 'Tenant ID (defaults to the requesting user\'s tenant)',
  })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

  @ApiProperty({
    description: 'Whether the feature should be enabled for this tenant',
    example: true,
  })
  @IsBoolean()
  enabled!: boolean;
}
