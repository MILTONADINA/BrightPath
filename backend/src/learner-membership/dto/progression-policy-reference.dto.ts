import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import {
  POLICY_REFERENCE_KINDS,
  type PolicyReferenceKind,
} from '../progression-policy-references.helper';

/** FR-012 (f). Tenant, school and author are never fields: the server takes them. */
const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class ProgressionPolicyReferenceAddDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: POLICY_REFERENCE_KINDS })
  @IsIn(POLICY_REFERENCE_KINDS)
  kind!: PolicyReferenceKind;

  @ApiProperty({ minLength: 1, maxLength: 120 })
  @Transform(trimmed)
  @IsString()
  @Length(1, 120)
  title!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: 1000,
    description: 'What the record says, or where the school keeps it',
  })
  @Transform(trimmed)
  @IsString()
  @Length(1, 1000)
  body!: string;
}

export class ProgressionPolicyReferenceQueryDto {
  @ApiPropertyOptional({ enum: POLICY_REFERENCE_KINDS })
  @IsOptional()
  @IsIn(POLICY_REFERENCE_KINDS)
  kind?: PolicyReferenceKind;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 2147483647,
    description: 'next_cursor of the previous page',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  cursor?: number;
}

export class ProgressionPolicyReferenceViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() reference_no!: number;
  @ApiProperty({ enum: POLICY_REFERENCE_KINDS }) kind!: PolicyReferenceKind;
  @ApiProperty({ description: 'What a policy version cites' }) code!: string;
  @ApiProperty() title!: string;
  @ApiProperty() body!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class ProgressionPolicyReferencePageDto {
  /** INV-VERIFY-202: cursor paged by reference number over live rows. */
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [ProgressionPolicyReferenceViewDto], maxItems: 100 })
  data!: ProgressionPolicyReferenceViewDto[];
  @ApiProperty({ nullable: true, type: Number })
  next_cursor!: number | null;
  @ApiProperty({ description: 'True when no further page exists' })
  complete!: boolean;
}
