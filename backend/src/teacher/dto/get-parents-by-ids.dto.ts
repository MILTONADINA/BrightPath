import { IsArray, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GetParentsByIdsDto {
  @ApiProperty({
    description: 'List of parent user IDs to retrieve',
    type: [String],
  })
  @IsArray()
  @IsString({ each: true })
  ids!: string[];
}
