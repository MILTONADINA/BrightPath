import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, IsUUID, MaxLength } from 'class-validator';
import { RETAINED_READ_KIND } from '../retained-report-data.guard';

/**
 * J203/BM-345 (FR-032): the create lane takes the report kind and the as-of
 * identity of a report the caller may read at that moment, and nothing else.
 */
export class SyncRetainedReportCreateDto {
  @ApiProperty({ enum: [RETAINED_READ_KIND] })
  @IsIn([RETAINED_READ_KIND])
  report_kind!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MaxLength(200)
  as_of_identity!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}
