import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyGradesDto {
  // R14-06: gradeIds drives a single `id IN (...)` updateMany; cap the IN-list so
  // a caller cannot force a multi-megabyte query plan. Each element maps to the
  // grades.id @db.Uuid column, so @IsUUID rejects malformed ids at the boundary
  // (400) instead of letting Postgres 22P02 (P2023) 500 inside updateMany/count.
  @ApiProperty({
    description: 'List of grade IDs to verify (1..500)',
    type: [String],
    minItems: 1,
    maxItems: 500,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @IsUUID('all', { each: true })
  gradeIds!: string[];
}
