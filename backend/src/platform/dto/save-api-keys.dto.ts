import { IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsBoolean } from 'class-validator';

export class ApiKeyItemDto {
  @ApiProperty({ description: 'Name of the API key' })
  @IsString()
  name!: string;

  @ApiProperty({ description: 'The API key value' })
  @IsString()
  key!: string;

  @ApiProperty({ description: 'Whether the API key is enabled' })
  @IsBoolean()
  enabled!: boolean;
}

export class SaveApiKeysDto {
  @ApiProperty({
    description: 'List of API keys to save',
    type: [ApiKeyItemDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ApiKeyItemDto)
  keys!: ApiKeyItemDto[];
}
