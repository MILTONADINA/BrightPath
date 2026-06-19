import { ArrayMaxSize, ArrayMinSize, IsArray, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyGradesDto {
  // R14-06: gradeIds drives a single `id IN (...)` updateMany; cap the IN-list so
  // a caller cannot force a multi-megabyte query plan. Mirrors PublishBulkGradesDto.
  @ApiProperty({
    description: 'List of grade IDs to verify (1..500)',
    type: [String],
    minItems: 1,
    maxItems: 500,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @IsString({ each: true })
  gradeIds!: string[];
}
