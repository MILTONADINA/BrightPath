import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength } from 'class-validator';

export class PreloadDatasetParamsDto {
  @ApiProperty({
    example: 'staff_offline_preload',
    description: 'Closed-list dataset id; any other id is a 404',
    maxLength: 80,
  })
  @IsString()
  @MaxLength(80)
  @Matches(/^[a-z][a-z0-9_]*$/)
  datasetId!: string;
}
