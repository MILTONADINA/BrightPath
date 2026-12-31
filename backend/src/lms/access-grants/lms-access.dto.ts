import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsDate,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { canonicalPersonId } from '../../auth/canonical-ids.helper';
import { queryInt } from '../../common/dto/query-int.transform';
import {
  LmsHistoryQueryDto,
  LmsSchoolQueryDto,
  LmsVersionReceiptDto,
} from '../lms-lifecycle.dto';
import { historyPageDto } from '../lms-history-page';

/**
 * Feature-30 FR-034: a subject or record id is compared, chained and stored in
 * one spelling; the database compares a uuid whatever its letter case.
 */
const OneSpelling = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? canonicalPersonId(value) : value,
  );

export const ACCESS_FAMILIES = {
  lms_guardian_material: 'lms_guardian_material',
  lms_accommodation: 'lms_accommodation',
} as const;

/**
 * The decision every access write carries. Without `draftId` the signed-in
 * person drafts it; with one, a named approver publishes that exact draft. The
 * requester is read from the stored draft and is never a request field.
 */
export class LmsAccessDecisionDto extends LmsSchoolQueryDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intentId!: string;
  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  baseVersion!: number;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  draftId?: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(500) reason!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(128) evidenceRef!: string;
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  provenanceRef!: string;
  @ApiProperty() @Type(() => Date) @IsDate() effectiveFrom!: Date;
  @ApiProperty() @Type(() => Date) @IsDate() effectiveUntil!: Date;
}

class LmsAccessPolicyValuesDto {
  @ApiProperty({ type: [String] })
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  purposes!: string[];

  @ApiProperty({ type: [String] })
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  projections!: string[];

  @ApiProperty({ type: [String] })
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  accommodationRules!: string[];
}

export class LmsAccessPolicyPublishDto extends LmsAccessDecisionDto {
  @ApiProperty({ enum: Object.values(ACCESS_FAMILIES) })
  @IsIn(Object.values(ACCESS_FAMILIES))
  family!: keyof typeof ACCESS_FAMILIES;

  @ApiProperty({ type: LmsAccessPolicyValuesDto })
  @IsObject()
  @ValidateNested()
  @Type(() => LmsAccessPolicyValuesDto)
  values!: LmsAccessPolicyValuesDto;
}

export class LmsGuardianTargetDto {
  @ApiProperty({ format: 'uuid' })
  @OneSpelling()
  @IsUUID()
  materialId!: string;
  @ApiProperty({ format: 'uuid' })
  @OneSpelling()
  @IsUUID()
  studentId!: string;
  @ApiProperty({ format: 'uuid' })
  @OneSpelling()
  @IsUUID()
  guardianUserId!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(64) purpose!: string;
  @ApiProperty({ enum: ['summary', 'content'] })
  @IsIn(['summary', 'content'])
  projection!: 'summary' | 'content';
  @ApiProperty({ minimum: 1 })
  @Transform(({ value }) => queryInt(value))
  @IsInt()
  @Min(1)
  @Max(2147483647)
  publicationVersion!: number;
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  releaseProfileVersion!: string;
}

export class LmsGuardianDecisionDto extends LmsAccessDecisionDto {
  @ApiProperty({ enum: ['approved', 'revoked'] })
  @IsIn(['approved', 'revoked'])
  state!: 'approved' | 'revoked';

  @ApiProperty({ type: LmsGuardianTargetDto })
  @IsObject()
  @ValidateNested()
  @Type(() => LmsGuardianTargetDto)
  target!: LmsGuardianTargetDto;
}

class LmsAccommodationTargetDto {
  @ApiProperty({ format: 'uuid' })
  @OneSpelling()
  @IsUUID()
  studentId!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(64) rule!: string;
  @ApiProperty({ enum: ['unknown', 'clear'] })
  @IsIn(['unknown', 'clear'])
  evidenceState!: 'unknown' | 'clear';
  @ApiProperty({ type: Object }) @IsObject() evidence!: Prisma.InputJsonObject;
}

export class LmsAccommodationDecisionDto extends LmsAccessDecisionDto {
  @ApiProperty({ enum: ['approved', 'revoked'] })
  @IsIn(['approved', 'revoked'])
  state!: 'approved' | 'revoked';

  @ApiProperty({ type: LmsAccommodationTargetDto })
  @IsObject()
  @ValidateNested()
  @Type(() => LmsAccommodationTargetDto)
  target!: LmsAccommodationTargetDto;
}

export class LmsGuardianReadQueryDto extends LmsGuardianTargetDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() schoolId!: string;
}

export class LmsGuardianHistoryQueryDto extends LmsHistoryQueryDto {
  @ApiProperty({ format: 'uuid' })
  @OneSpelling()
  @IsUUID()
  materialId!: string;
  @ApiProperty({ format: 'uuid' })
  @OneSpelling()
  @IsUUID()
  studentId!: string;
  @ApiProperty({ format: 'uuid' })
  @OneSpelling()
  @IsUUID()
  guardianUserId!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(64) purpose!: string;
}

export class LmsAccessPolicyViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() version!: number;
  @ApiProperty() family!: string;
  @ApiProperty({ type: Object }) values!: unknown;
  @ApiProperty() effectiveFrom!: Date;
  @ApiProperty() effectiveUntil!: Date;
}
export class LmsAccessPolicyPageDto extends historyPageDto(
  LmsAccessPolicyViewDto,
) {}

export class LmsGuardianDecisionViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() version!: number;
  @ApiProperty() state!: string;
  @ApiProperty() effectiveFrom!: Date;
  @ApiProperty() effectiveUntil!: Date;
}
export class LmsGuardianDecisionPageDto extends historyPageDto(
  LmsGuardianDecisionViewDto,
) {}

/** `stage` is present only when the answer is a draft: nothing was published. */
export class LmsAccessReceiptDto extends LmsVersionReceiptDto {
  @ApiPropertyOptional({ enum: ['draft'] }) stage?: 'draft';
}

/** A draft has no partition yet, so it carries no accommodation reference. */
export class LmsAccommodationReceiptDto extends LmsAccessReceiptDto {
  @ApiPropertyOptional({ nullable: true, type: String }) accommodationRef?:
    string | null;
}

/** The sealed request and evidence columns are never projected. */
export class LmsAccommodationViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ nullable: true, type: String }) accommodationRef!:
    string | null;
}
export class LmsAccommodationPageDto extends historyPageDto(
  LmsAccommodationViewDto,
) {}

export class LmsGuardianAccessDto {
  @ApiProperty() projection!: string;
  @ApiProperty() decisionId!: string;
}
