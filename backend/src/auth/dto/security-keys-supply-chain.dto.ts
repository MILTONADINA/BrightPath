import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';
import {
  KEY_PURPOSES,
  type KeyPurpose,
  type KeyState,
} from '../../common/graph-security-keys-supply-chain-policy-helper';
import {
  SURFACES,
  type Surface,
} from '../../common/deployment-artifact-identity.helper';

/** Feature 80 DTOs. No DTO carries or returns key material or a secret value. */

export class SecurityKeysListQueryDto {
  @ApiPropertyOptional({ enum: KEY_PURPOSES })
  @IsOptional()
  @IsIn(KEY_PURPOSES)
  purpose?: KeyPurpose;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Keyset cursor: id of the last row seen',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class SecurityKeysKeyVersionDto {
  @ApiProperty({ enum: KEY_PURPOSES }) purpose!: KeyPurpose;
  @ApiProperty() key_id!: string;
  @ApiProperty({ enum: ['ACTIVE', 'DECRYPT_ONLY', 'RETIRED'] })
  state!: KeyState;
  @ApiProperty({ description: '12-hex fingerprint prefix; never material' })
  fingerprint_prefix!: string;
  @ApiProperty() created_at!: string;
  @ApiProperty({ nullable: true, type: String }) rotated_at!: string | null;
  @ApiProperty({ nullable: true, type: String }) retire_after!: string | null;
  @ApiProperty({ description: 'Days since this version was created' })
  key_version_age_days!: number;
}

export class SecurityKeysKeyVersionPageDto {
  @ApiProperty({ type: [SecurityKeysKeyVersionDto] })
  items!: SecurityKeysKeyVersionDto[];
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}

export class SecurityKeysRotateDto {
  @ApiProperty({ description: 'Durable intent id (idempotency contract)' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: KEY_PURPOSES })
  @IsIn(KEY_PURPOSES)
  purpose!: KeyPurpose;

  @ApiProperty({
    description:
      'Key id of the new version already placed in the approved store',
  })
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{1,64}$/)
  requested_key_id!: string;

  @ApiProperty({ description: '12-hex fingerprint prefix of the new version' })
  @IsString()
  @Matches(/^[0-9a-f]{12}$/)
  fingerprint_prefix!: string;
}

export class SecurityKeysApproveDto {
  @ApiProperty({ description: 'Durable intent id (idempotency contract)' })
  @IsUUID()
  intent_id!: string;
}

export class SecurityKeysRotationDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: KEY_PURPOSES }) purpose!: KeyPurpose;
  @ApiProperty() requested_key_id!: string;
  @ApiProperty({ enum: ['PENDING_APPROVAL', 'APPLIED', 'EXPIRED'] })
  status!: 'PENDING_APPROVAL' | 'APPLIED' | 'EXPIRED';
  @ApiProperty() requested_at!: string;
  @ApiProperty({ nullable: true, type: String }) approved_at!: string | null;
}

export class SecurityKeysReleaseEvidenceQueryDto {
  @ApiProperty({ enum: SURFACES })
  @IsIn(SURFACES)
  surface!: Surface;
}

export class SecurityKeysEvidenceItemDto {
  @ApiProperty({
    enum: ['SCAN', 'PROVENANCE', 'HEADERS', 'SBOM', 'DEPLOYMENT'],
  })
  kind!: string;
  @ApiProperty({ enum: ['PASS', 'FAIL'] }) result!: string;
  @ApiProperty() population_count!: number;
  @ApiProperty() captured_at!: string;
}

export class SecurityKeysReleaseEvidenceDto {
  @ApiProperty({ enum: SURFACES }) surface!: Surface;
  @ApiProperty({
    nullable: true,
    type: String,
    description:
      'Set only after a passing post-activation deployment verification',
  })
  verified_artifact_digest!: string | null;
  @ApiProperty() tree_hash!: string;
  @ApiProperty() catalogue_digest!: string;
  @ApiProperty({ type: [SecurityKeysEvidenceItemDto] })
  evidence!: SecurityKeysEvidenceItemDto[];
  @ApiProperty({
    description: 'False when any required kind is missing or failing',
  })
  complete!: boolean;
}
