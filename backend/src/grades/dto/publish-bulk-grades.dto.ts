import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsUUID } from 'class-validator';

export class PublishBulkGradesDto {
  @ApiProperty({ description: 'List of grade IDs to publish', type: [String] })
  @IsArray()
  @IsUUID('4', { each: true })
  ids!: string[];
}
