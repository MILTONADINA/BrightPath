import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Response documentation for GET /security/settings (existing route; shape of
 * SecuritySettingsView). Feature 80 US-80.3 / US-80.4 adds the supply-chain
 * posture block. No field carries a secret, key material, digest or key id.
 */

export class SecurityKeysSupplyChainPostureDto {
  @ApiProperty({
    description:
      'Current passing, populated SCAN evidence exists for the running artifact',
  })
  supply_chain_scans!: boolean;

  @ApiProperty({
    description:
      'Current passing PROVENANCE evidence exists for the running artifact',
  })
  build_provenance!: boolean;

  @ApiProperty({
    description:
      'Current passing SBOM evidence exists for the running artifact',
  })
  sbom!: boolean;

  @ApiProperty({
    description:
      'Current passing HEADERS evidence exists for the running artifact',
  })
  security_headers!: boolean;

  @ApiProperty({
    description: 'Every key purpose has exactly one ACTIVE key version',
  })
  key_versioning!: boolean;

  @ApiProperty({
    type: [String],
    description: 'One static note per control, in field order',
  })
  notes!: string[];
}

export class SecuritySettingsEnforcementDto {
  @ApiProperty() require_mfa!: boolean;
  @ApiProperty() lockout!: boolean;
  @ApiProperty() password_policy!: boolean;
  @ApiProperty() ip_whitelist!: boolean;
  @ApiProperty() session_policy!: boolean;

  @ApiProperty({ type: [String] })
  notes!: string[];

  @ApiPropertyOptional({
    type: () => SecurityKeysSupplyChainPostureDto,
    description:
      'Supply-chain and key-version posture; all false without current evidence',
  })
  supply_chain?: SecurityKeysSupplyChainPostureDto;
}

export class SecuritySettingsResponseDto {
  @ApiProperty() require_mfa!: boolean;
  @ApiProperty() session_timeout_minutes!: number;
  @ApiProperty() password_min_length!: number;
  @ApiProperty() password_require_special!: boolean;
  @ApiProperty() max_login_attempts!: number;
  @ApiProperty() lockout_duration_minutes!: number;
  @ApiProperty() ip_whitelist_enabled!: boolean;

  @ApiProperty({ type: () => SecuritySettingsEnforcementDto })
  enforcement!: SecuritySettingsEnforcementDto;
}
