import { IsArray, IsString, ArrayMaxSize } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GetParentsByIdsDto {
  @ApiProperty({
    description: 'List of parent user IDs to retrieve',
    type: [String],
  })
  @ArrayMaxSize(100)
  @IsArray()
  @IsString({ each: true })
  ids!: string[];
}
