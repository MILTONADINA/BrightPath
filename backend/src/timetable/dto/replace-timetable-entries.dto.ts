import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, ValidateNested } from 'class-validator';
import { ApiProperty, OmitType } from '@nestjs/swagger';
import {
  CreateTimetableEntryDto,
  MAX_BULK_TIMETABLE_ENTRIES,
} from './timetable.dto';

/**
 * One replacement row. The route owns timetable_id, so accepting it in each
 * client row would permit a mismatched or cross-timetable replacement intent.
 */
export class ReplaceTimetableEntryDto extends OmitType(
  CreateTimetableEntryDto,
  ['timetable_id'] as const,
) {}

/** One all-or-nothing replacement intent for a timetable. */
export class ReplaceTimetableEntriesDto {
  @ApiProperty({
    type: () => [ReplaceTimetableEntryDto],
    maxItems: MAX_BULK_TIMETABLE_ENTRIES,
    description:
      'Complete desired entry set. An empty array intentionally clears the timetable.',
  })
  @IsArray()
  @ArrayMaxSize(MAX_BULK_TIMETABLE_ENTRIES)
  @ValidateNested({ each: true })
  @Type(() => ReplaceTimetableEntryDto)
  entries!: ReplaceTimetableEntryDto[];
}
