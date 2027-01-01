import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import type { RecordAction, RecordContent } from './lms-record.family';

export const MEDIA_CODECS = ['aac', 'mp3', 'opus', 'avif', 'jpeg', 'webp'];
export const MEDIA_CONTAINERS = ['m4a', 'mp3', 'ogg', 'webm', 'image'];

export interface RecordDraftInput {
  intentId: string;
  action: RecordAction;
  reason: string;
  evidenceRef: string;
  targetDraftId?: string;
  content: Partial<RecordContent>;
}

/** Required for the one action; validated for every other that sends it. */
function requiredFor(action: RecordAction) {
  return ValidateIf(
    (dto: { action?: string }, value) =>
      dto.action === action || value !== undefined,
  );
}

class DraftBaseDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intentId!: string;
  @ApiProperty({ enum: ['set', 'withdraw'] })
  @IsIn(['set', 'withdraw'])
  action!: RecordAction;
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
  @ApiProperty({ maxLength: 128 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(128)
  evidenceRef!: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @requiredFor('withdraw')
  @IsUUID()
  targetDraftId?: string;
}

const whenSet = requiredFor('set');

export class LmsDiscussionPolicyDraftDto extends DraftBaseDto {
  @ApiPropertyOptional({ minimum: 1 })
  @whenSet
  @IsInt()
  @Min(1)
  @Max(36500)
  appealWindowDays?: number;
  @ApiPropertyOptional()
  @whenSet
  @IsBoolean()
  quarantineHidesDescendants?: boolean;
}

export class LmsCompletionDraftDto extends DraftBaseDto {
  @ApiPropertyOptional({ format: 'uuid' }) @whenSet @IsUUID() courseId?: string;
  @ApiPropertyOptional({ format: 'uuid' }) @whenSet @IsUUID() moduleId?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @whenSet
  @IsUUID()
  learnerId?: string;
}

export class LmsMediaDraftDto extends DraftBaseDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @whenSet
  @IsUUID()
  materialId?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @whenSet
  @IsUUID()
  measurementId?: string;
  @ApiPropertyOptional({ enum: MEDIA_CODECS })
  @whenSet
  @IsIn(MEDIA_CODECS)
  codec?: string;
  @ApiPropertyOptional({ enum: MEDIA_CONTAINERS })
  @whenSet
  @IsIn(MEDIA_CONTAINERS)
  container?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @whenSet
  @IsUUID()
  alternativeMaterialId?: string;
}

export class LmsPublishRecordDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intentId!: string;
  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  baseVersion!: number;
}

export class LmsRecordWindowDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^[0-9]{1,18}$/)
  after?: string;
}

export class LmsRecordChoicesDto {
  @ApiProperty({
    enum: ['course', 'module', 'learner', 'material', 'measurement'],
  })
  @IsIn(['course', 'module', 'learner', 'material', 'measurement'])
  kind!: 'course' | 'module' | 'learner' | 'material' | 'measurement';
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  courseId?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class LmsRecordRowDto {
  @ApiProperty() id!: string;
  @ApiProperty() action!: string;
  @ApiProperty() summary!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() evidenceRef!: string;
  @ApiProperty() baseVersion!: number;
  @ApiProperty({ nullable: true, type: Number }) version!: number | null;
  @ApiProperty() draftedByMe!: boolean;
  @ApiProperty() newest!: boolean;
}
export class LmsRecordPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [LmsRecordRowDto] }) items!: LmsRecordRowDto[];
  @ApiProperty({ nullable: true, type: String }) nextAfter!: string | null;
}
export class LmsRecordChoiceDto {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
}
export class LmsRecordChoicePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [LmsRecordChoiceDto] }) items!: LmsRecordChoiceDto[];
  @ApiProperty({ nullable: true, type: String }) nextAfter!: string | null;
}
export class LmsRecordDraftReceiptDto {
  @ApiProperty() id!: string;
  @ApiProperty() baseVersion!: number;
}
