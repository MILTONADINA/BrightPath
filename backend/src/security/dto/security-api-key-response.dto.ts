import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ApiKeyEnforcementDto {
  @ApiProperty({ example: false })
  authenticates_requests!: boolean;

  @ApiProperty({ example: false })
  scopes_enforced!: boolean;

  @ApiProperty({ example: false })
  rate_limit_enforced!: boolean;

  @ApiProperty({ example: false })
  expiry_enforced!: boolean;

  @ApiProperty({ type: [String] })
  notes!: string[];
}

export class ApiKeyViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() tenant_id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() key_prefix!: string;
  @ApiProperty({ type: [String] }) permissions!: string[];
  @ApiProperty() rate_limit!: number;
  @ApiPropertyOptional({ type: String, nullable: true })
  expires_at?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  last_used_at?: string | null;
  @ApiProperty() is_active!: boolean;
  @ApiProperty({ enum: ['active', 'expired', 'revoked'] })
  status!: 'active' | 'expired' | 'revoked';
  @ApiProperty() created_at!: string;
}

export class ApiKeyPageInfoDto {
  @ApiProperty() hasMore!: boolean;
  @ApiPropertyOptional({ type: String, nullable: true })
  nextCursor!: string | null;
}

export class ApiKeyPageResponseDto {
  @ApiProperty({ type: [ApiKeyViewDto] }) items!: ApiKeyViewDto[];
  @ApiProperty() total!: number;
  @ApiProperty({ type: ApiKeyPageInfoDto }) pageInfo!: ApiKeyPageInfoDto;
  @ApiProperty({ type: ApiKeyEnforcementDto })
  enforcement!: ApiKeyEnforcementDto;
}

export class ApiKeyUnavailableResponseDto {
  @ApiProperty({ example: 'API_KEY_AUTHENTICATION_UNAVAILABLE' })
  code!: string;

  @ApiProperty()
  message!: string;

  @ApiProperty({ type: ApiKeyEnforcementDto })
  enforcement!: ApiKeyEnforcementDto;
}
