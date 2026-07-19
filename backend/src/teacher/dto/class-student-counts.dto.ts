import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsUUID } from 'class-validator';

export class ClassStudentCountsDto {
  @ApiProperty({
    description: 'Class section IDs to count enrolled students for',
    type: [String],
    format: 'uuid',
    maxItems: 100,
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true })
  classIds!: string[];
}
