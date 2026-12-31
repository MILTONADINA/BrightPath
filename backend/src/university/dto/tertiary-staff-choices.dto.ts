import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** What each staff screen picks from. Closed lists. */
export const DRAFT_CHOICE_KINDS = [
  'course',
  'programme',
  'academic_programme',
  'load_kind',
] as const;
export const OFFERING_CHOICE_KINDS = [
  'offering',
  'programme',
  'period',
  'provider',
  'lecturer',
] as const;
export type DraftChoiceKind = (typeof DRAFT_CHOICE_KINDS)[number];
export type OfferingChoiceKind = (typeof OFFERING_CHOICE_KINDS)[number];

export class StaffChoicesQueryDto {
  @ApiProperty({ description: 'School the choices belong to' })
  @IsUUID()
  organization_id!: string;
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
  @ApiPropertyOptional({ description: 'next_cursor of the previous page' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  cursor?: string;
}
export class DraftChoicesQueryDto extends StaffChoicesQueryDto {
  @ApiProperty({ enum: DRAFT_CHOICE_KINDS })
  @IsIn(DRAFT_CHOICE_KINDS)
  kind!: DraftChoiceKind;
}
export class OfferingChoicesQueryDto extends StaffChoicesQueryDto {
  @ApiProperty({ enum: OFFERING_CHOICE_KINDS })
  @IsIn(OFFERING_CHOICE_KINDS)
  kind!: OfferingChoiceKind;
  @ApiPropertyOptional({
    description: 'Lecturers: the programme they must be qualified for',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  programme_key?: string;
}

export class StaffChoiceDto {
  @ApiProperty({ description: 'The value the write takes: an id or a key' })
  id!: string;
  @ApiProperty() label!: string;
  @ApiPropertyOptional({ description: 'Latest version of a versioned item' })
  version?: number;
  @ApiPropertyOptional({ enum: ['course', 'programme'] })
  kind?: 'course' | 'programme';
  @ApiPropertyOptional({
    type: [String],
    description: 'Drafts: the course keys this item needs beside it',
  })
  depends_on?: string[];
  @ApiPropertyOptional({
    description: 'Drafts: whether you wrote a version, so another must publish',
  })
  drafted_by_you?: boolean;
  @ApiPropertyOptional({
    description: 'Offering programmes: the catalogue publication they are in',
  })
  catalogue_version?: number;
}
export class StaffChoicePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [StaffChoiceDto] }) data!: StaffChoiceDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}
