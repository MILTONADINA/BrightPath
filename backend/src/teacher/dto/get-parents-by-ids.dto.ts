import { IsArray, IsString, ArrayMaxSize, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GetParentsByIdsDto {
  @ApiProperty({
    description: 'List of parent user IDs to retrieve',
    type: [String],
    maxItems: 100,
  })
  @ArrayMaxSize(100)
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(100)
  @MaxLength(64, { each: true })
  ids!: string[];
}
