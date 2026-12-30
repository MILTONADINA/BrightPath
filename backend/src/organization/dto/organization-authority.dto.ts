import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  Allow,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { ASSIGNABLE_OPERATIONS } from '../../common/capabilities/institution-model-authority.capabilities';

/**
 * Feature 62 authority DTOs (FR-009/010/011/013/014). The global
 * ValidationPipe runs with whitelist + forbidNonWhitelisted, so tenant_id,
 * provider credentials and any unknown property are rejected with 400. The
 * three recipient fields on the composition DTO are declared ONLY so the
 * service can answer the specific 400 RECIPIENTS_NOT_ACCEPTED; any value is
 * refused and never read as an audience.
 */

const REF_PATTERN = /^[A-Za-z0-9._:-]+$/;
export const MERCHANT_ENVIRONMENTS = ['sandbox', 'production'] as const;
export const AUDIENCE_STATUSES = [
  'eligible',
  'dispatching',
  'sent_sandbox',
  'denied',
] as const;

class InstitutionModelLeafScopedDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Leaf school organization (ADR-006); never the group root.',
  })
  @IsUUID()
  organization_id!: string;
}

class InstitutionModelIntentDto extends InstitutionModelLeafScopedDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; send the same value as Idempotency-Key.',
  })
  @IsUUID()
  intent_id!: string;
}

export class InstitutionModelPageQueryDto {
  @ApiPropertyOptional({
    description: 'Opaque cursor: the id after which to continue.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  after?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class InstitutionModelLeafPageQueryDto extends InstitutionModelPageQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class InstitutionModelOptionalLeafPageQueryDto extends InstitutionModelPageQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Narrow to one authorized leaf.',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;
}

// ---------------------------------------------------------------- FR-010
export class InstitutionModelStaffAssignmentCreateDto extends InstitutionModelIntentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'The staff member (auth user id) being assigned.',
  })
  @IsUUID()
  staff_user_id!: string;

  @ApiProperty({
    enum: ASSIGNABLE_OPERATIONS,
    description: 'The exact operation this assignment permits.',
  })
  @IsIn(ASSIGNABLE_OPERATIONS)
  operation_id!: (typeof ASSIGNABLE_OPERATIONS)[number];

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effective_from!: string;

  @ApiPropertyOptional({
    format: 'date-time',
    nullable: true,
    description: 'Must be after effective_from.',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_to?: string;
}

export class InstitutionModelRevocationDto extends InstitutionModelIntentDto {
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Length(1, 500)
  reason!: string;
}

export class InstitutionModelStaffAssignmentDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) staff_user_id!: string;
  @ApiProperty() operation_id!: string;
  @ApiProperty({ format: 'date-time' }) effective_from!: Date;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  effective_to!: Date | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  revoked_at!: Date | null;
  @ApiProperty({ nullable: true, type: String }) revocation_reason!:
    string | null;
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: Date;
}

class InstitutionModelPageMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ nullable: true, type: String }) nextCursor!: string | null;
}

export class InstitutionModelStaffAssignmentPageDto {
  @ApiProperty({ type: [InstitutionModelStaffAssignmentDto] })
  data!: InstitutionModelStaffAssignmentDto[];
  @ApiProperty({ type: InstitutionModelPageMetaDto })
  meta!: InstitutionModelPageMetaDto;
}

// ---------------------------------------------------------------- FR-009
export class InstitutionModelCurrencyLineDto {
  @ApiProperty({
    nullable: true,
    type: String,
    description: 'ISO 4217; null when the invoice holds none. Never merged.',
  })
  currency!: string | null;
  @ApiProperty() status!: string;
  @ApiProperty() invoice_count!: number;
  @ApiProperty({
    description: 'Decimal string; summed only within this currency.',
  })
  total_amount!: string;
  @ApiProperty({
    description: 'Decimal string; summed only within this currency.',
  })
  amount_paid!: string;
}

export class InstitutionModelNetworkLeafReportDto {
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: [InstitutionModelCurrencyLineDto] })
  lines!: InstitutionModelCurrencyLineDto[];
}

export class InstitutionModelNetworkReportPageDto {
  @ApiProperty({ type: [InstitutionModelNetworkLeafReportDto] })
  data!: InstitutionModelNetworkLeafReportDto[];
  @ApiProperty({ type: InstitutionModelPageMetaDto })
  meta!: InstitutionModelPageMetaDto;
  @ApiProperty({
    description: 'Leaves without an explicit grant are omitted, not counted.',
  })
  not_shown!: string;
}

// ---------------------------------------------------------------- FR-011
export class InstitutionModelCompositionCreateDto extends InstitutionModelIntentDto {
  @ApiProperty({
    maxLength: 120,
    description: 'The one purpose this content is for.',
  })
  @IsString()
  @Length(1, 120)
  @Matches(REF_PATTERN)
  purpose_id!: string;

  @ApiProperty({ maxLength: 40 })
  @IsString()
  @Length(1, 40)
  @Matches(REF_PATTERN)
  channel!: string;

  @ApiProperty({
    minimum: 1,
    description: 'Exact content version being composed.',
  })
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  content_version!: number;

  @ApiPropertyOptional({ maxLength: 200, nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  subject?: string;

  @ApiProperty({ maxLength: 5000 })
  @IsString()
  @Length(1, 5000)
  body!: string;

  @ApiPropertyOptional({
    description:
      'Not accepted: any value answers 400 COMMUNICATION.RECIPIENTS.NOT_ACCEPTED.',
    deprecated: true,
  })
  @Allow()
  recipient_ids?: unknown;

  @ApiPropertyOptional({
    description:
      'Not accepted: any value answers 400 COMMUNICATION.RECIPIENTS.NOT_ACCEPTED.',
    deprecated: true,
  })
  @Allow()
  recipients?: unknown;

  @ApiPropertyOptional({
    description:
      'Not accepted: any value answers 400 COMMUNICATION.RECIPIENTS.NOT_ACCEPTED.',
    deprecated: true,
  })
  @Allow()
  audience?: unknown;
}

export class InstitutionModelDispatchDto extends InstitutionModelIntentDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: 100,
    default: 25,
    description: 'Recipients to attempt in this call.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class InstitutionModelCompositionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() purpose_id!: string;
  @ApiProperty() channel!: string;
  @ApiProperty() content_version!: number;
  @ApiProperty() content_digest!: string;
  @ApiProperty({ nullable: true, type: String }) subject!: string | null;
  @ApiProperty() body!: string;
  @ApiProperty() audience_count!: number;
  @ApiProperty({ format: 'uuid' }) author_id!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: Date;
}

export class InstitutionModelAudienceMemberDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) subject_id!: string;
  @ApiProperty({ format: 'uuid' }) recipient_id!: string;
  @ApiProperty({ enum: AUDIENCE_STATUSES }) status!: string;
  @ApiProperty({ nullable: true, type: String }) denial_reason!: string | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  dispatched_at!: Date | null;
}

export class InstitutionModelAudiencePageDto {
  @ApiProperty({ type: [InstitutionModelAudienceMemberDto] })
  data!: InstitutionModelAudienceMemberDto[];
  @ApiProperty({ type: InstitutionModelPageMetaDto })
  meta!: InstitutionModelPageMetaDto;
}

export class InstitutionModelDispatchSummaryDto {
  @ApiProperty({ format: 'uuid' }) composition_id!: string;
  @ApiProperty() attempted!: number;
  @ApiProperty() sent_sandbox!: number;
  @ApiProperty() denied!: number;
  @ApiProperty() remaining!: number;
}

// ---------------------------------------------------------- FR-013/014
export class InstitutionModelMerchantBindingProposeDto extends InstitutionModelIntentDto {
  @ApiProperty({
    maxLength: 120,
    description: 'An admitted provider operation id.',
  })
  @IsString()
  @Length(1, 120)
  @Matches(REF_PATTERN)
  provider_operation_id!: string;

  @ApiProperty({ enum: MERCHANT_ENVIRONMENTS })
  @IsIn(MERCHANT_ENVIRONMENTS)
  environment!: (typeof MERCHANT_ENVIRONMENTS)[number];

  @ApiProperty({
    maxLength: 120,
    description: 'Merchant owner reference (not a credential).',
  })
  @IsString()
  @Length(1, 120)
  @Matches(REF_PATTERN)
  merchant_owner_ref!: string;

  @ApiProperty({
    maxLength: 120,
    description: 'Merchant account reference (not a credential).',
  })
  @IsString()
  @Length(1, 120)
  @Matches(REF_PATTERN)
  merchant_account_ref!: string;
}

export class InstitutionModelMerchantBindingApproveDto extends InstitutionModelIntentDto {
  @ApiProperty({
    description: 'binding_digest of the exact proposal the approver reviewed.',
  })
  @IsString()
  @Length(64, 64)
  @Matches(/^[a-f0-9]{64}$/)
  reviewed_digest!: string;

  @ApiPropertyOptional({
    maxLength: 200,
    description:
      'Evidence the owner was verified; absent answers 422 MERCHANT.OWNER.UNVERIFIED.',
  })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  @Matches(REF_PATTERN)
  owner_verification_ref?: string;

  @ApiPropertyOptional({
    description:
      'The approver attests the owner verification evidence; false or absent answers 422.',
  })
  @IsOptional()
  @IsBoolean()
  owner_verified?: boolean;
}

export class InstitutionModelMerchantBindingDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() provider_operation_id!: string;
  @ApiProperty({ enum: MERCHANT_ENVIRONMENTS }) environment!: string;
  @ApiProperty({ description: 'Masked reference.' })
  merchant_owner_ref!: string;
  @ApiProperty({ description: 'Masked reference.' })
  merchant_account_ref!: string;
  @ApiProperty({ enum: ['proposed', 'active', 'superseded', 'revoked'] })
  state!: string;
  @ApiProperty() binding_digest!: string;
  @ApiProperty({ format: 'uuid' }) proposed_by!: string;
  @ApiProperty({ format: 'uuid', nullable: true, type: String }) approved_by!:
    string | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  effective_from!: Date | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  effective_to!: Date | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  revoked_at!: Date | null;
  @ApiProperty({ format: 'date-time' }) created_at!: Date;
}

export class InstitutionModelMerchantBindingPageDto {
  @ApiProperty({ type: [InstitutionModelMerchantBindingDto] })
  data!: InstitutionModelMerchantBindingDto[];
  @ApiProperty({ type: InstitutionModelPageMetaDto })
  meta!: InstitutionModelPageMetaDto;
}
