import { ApiProperty, IntersectionType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PageWindowQueryDto } from '../../common/dto/page-window.dto';
import { LmsSchoolQueryDto } from '../lms-lifecycle.dto';

/** The signed record every evidence write carries; `preparedBy` drafted it. */
export class LmsEvidenceWriteDto extends LmsSchoolQueryDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intentId!: string;
  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  baseVersion!: number;
  @ApiProperty({ format: 'uuid' }) @IsUUID() preparedBy!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(500) reason!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(128) evidenceRef!: string;
}

export class LmsDiscussionPolicyWriteDto extends LmsEvidenceWriteDto {
  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  appealWindowDays!: number;

  @ApiProperty() @IsBoolean() quarantineHidesDescendants!: boolean;
}

export class LmsCompletionWriteDto extends LmsEvidenceWriteDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() courseId!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() moduleId!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() learnerId!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(128) outcomeRef!: string;
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  criterionVersion!: string;
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  sourceVersion!: string;
}

export class LmsMediaWriteDto extends LmsEvidenceWriteDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() materialId!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(64) profileId!: string;
  @ApiProperty() @Matches(/^[0-9a-f]{64}$/) artifactHash!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() measurementId!: string;
}

export class LmsCompletionQueryDto extends LmsSchoolQueryDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() courseId!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() moduleId!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() learnerId!: string;
}
export class LmsCompletionHistoryQueryDto extends IntersectionType(
  LmsCompletionQueryDto,
  PageWindowQueryDto,
) {}

export class LmsMediaQueryDto extends LmsSchoolQueryDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() materialId!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(64) profileId!: string;
}
export class LmsMediaHistoryQueryDto extends IntersectionType(
  LmsMediaQueryDto,
  PageWindowQueryDto,
) {}

export class LmsEvidenceReceiptDto {
  @ApiProperty() id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ nullable: true, type: String }) supersedesId!: string | null;
}

export class LmsDiscussionPolicyViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ nullable: true, type: Number }) appealWindowDays!:
    number | null;
  @ApiProperty({ nullable: true, type: Boolean }) quarantineHidesDescendants!:
    boolean | null;
}

export class LmsCompletionViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() version!: number;
  @ApiProperty() source!: string;
  @ApiProperty({ nullable: true, type: Date }) revokedAt!: Date | null;
}

export class LmsMediaViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() version!: number;
  @ApiProperty() codec!: string;
  @ApiProperty() container!: string;
  @ApiProperty({ description: 'Bytes, as a decimal string' }) byteSize!: string;
}
