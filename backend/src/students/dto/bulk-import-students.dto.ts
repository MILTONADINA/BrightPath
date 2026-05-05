import { IsArray } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class BulkImportStudentsDto {
  @ApiProperty({
    description: 'Array of student records to import',
    type: [Object],
  })
  @IsArray()
  students!: unknown[];
}
