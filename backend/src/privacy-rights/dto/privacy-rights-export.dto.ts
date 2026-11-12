import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  ValidateNested,
} from 'class-validator';
import { RIGHTS_STORES } from '../rights-case-policy.helper';

/** Feature 83 FR-015: one lawfully withheld element and its basis. */
export class PrivacyRightsExportWithholdingDto {
  @ApiProperty({ maxLength: 100, description: 'Source the field comes from' })
  @IsString()
  @Length(1, 100)
  source!: string;

  @ApiProperty({ maxLength: 100, description: 'Field withheld from the copy' })
  @IsString()
  @Length(1, 100)
  field!: string;

  @ApiProperty({
    maxLength: 200,
    description: 'Lawful exemption basis reference (never the field value)',
  })
  @IsString()
  @Length(1, 200)
  basis_ref!: string;
}

export class PrivacyPrepareRightsExportDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maxLength: 1000,
    description: 'How the requester appeals a lawful denial or redaction',
  })
  @IsString()
  @Length(1, 1000)
  appeal_path!: string;

  @ApiPropertyOptional({ type: [PrivacyRightsExportWithholdingDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PrivacyRightsExportWithholdingDto)
  withholdings?: PrivacyRightsExportWithholdingDto[];
}

export class PrivacyIssueRightsExportCapabilityDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'The verified requester the capability is bound to; any other value is refused',
  })
  @IsUUID()
  requester_ref!: string;
}

export class PrivacyRedeemRightsExportDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  case_id!: string;

  @ApiProperty({
    minLength: 32,
    maxLength: 128,
    description: 'Single-use capability token (sent in the body, never a URL)',
  })
  @IsString()
  @Length(32, 128)
  token!: string;
}

export class PrivacyRightsExportWithheldDto {
  @ApiProperty() source!: string;
  @ApiProperty() field!: string;
  @ApiProperty() basis_ref!: string;
}

export class PrivacyRightsExportCopyDto {
  @ApiProperty() copy!: string;
  @ApiProperty({ enum: RIGHTS_STORES }) store!: string;
  @ApiProperty({ enum: ['COMPLETE', 'PARTIAL', 'UNAVAILABLE', 'LEGAL_HOLD'] })
  state!: string;
}

/** The manifest: never the exported records themselves. */
export class PrivacyRightsExportManifestDto {
  @ApiProperty({ format: 'uuid' }) export_id!: string;
  @ApiProperty({ format: 'uuid' }) case_id!: string;
  @ApiProperty({ description: 'Stable SHA-256 digest of the export' })
  digest!: string;
  @ApiProperty() record_count!: number;
  @ApiProperty() redacted_third_party_fields!: number;
  @ApiProperty({ type: [PrivacyRightsExportWithheldDto] })
  withheld!: PrivacyRightsExportWithheldDto[];
  @ApiProperty({ type: [PrivacyRightsExportCopyDto] })
  copies!: PrivacyRightsExportCopyDto[];
  @ApiProperty() appeal_path!: string;
  @ApiProperty({ enum: ['MANUAL_THROUGH_SCHOOL'] }) delivery!: string;
  @ApiProperty() artifact_available!: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class PrivacyRightsExportCapabilityDto {
  @ApiProperty({ format: 'uuid' }) capability_id!: string;
  @ApiProperty({ format: 'uuid' }) case_id!: string;
  @ApiProperty({ description: 'Shown once; only its digest is stored' })
  token!: string;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: Date;
  @ApiProperty({ enum: ['MANUAL_THROUGH_SCHOOL'] }) delivery!: string;
  @ApiProperty({ description: 'Irreversibility notice i18n key' })
  notice_key!: string;
}
