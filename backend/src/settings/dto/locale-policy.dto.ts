import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/** GET /settings/locale-policy query: the school whose policy view is read. */
export class LocalePolicyViewQueryDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Target school (ADR-006 leaf); checked against your scope',
  })
  @IsUUID('4')
  organization_id!: string;
}

export class LocalePolicyJurisdictionDto {
  @ApiProperty({ enum: ['configured', 'not_configured'] })
  status!: 'configured' | 'not_configured';

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'ISO 3166-1 alpha-2, server-derived',
  })
  country_code!: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Counsel-approved legal and data-class matrix version',
  })
  matrix_version!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  rights_deadline_policy_ref!: string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) retention_policy_ref!:
    string | null;
}

export class LocalePolicyVariantDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: ['curriculum', 'calendar', 'accreditor'] })
  kind!: string;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
  @ApiProperty() version!: string;
  @ApiProperty({
    enum: ['available', 'unavailable_pending_schema'],
    description:
      'Unavailable variants answer "unavailable pending its own schema and acceptance"',
  })
  availability!: 'available' | 'unavailable_pending_schema';
}

/** Locale/country settings view (Screen Requirements; FR-009, FR-010). */
export class LocalePolicyViewDto {
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ description: 'Server-derived from the school record' })
  institution_type!: string;
  @ApiProperty({ type: LocalePolicyJurisdictionDto })
  jurisdiction!: LocalePolicyJurisdictionDto;
  @ApiProperty({ type: [LocalePolicyVariantDto], maxItems: 100 })
  variants!: LocalePolicyVariantDto[];
  @ApiProperty({
    description:
      'True when more than 100 variants exist (declared completeness)',
  })
  variants_truncated!: boolean;
}
