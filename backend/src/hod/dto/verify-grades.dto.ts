import { IsArray, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyGradesDto {
  @ApiProperty({ description: 'List of grade IDs to verify', type: [String] })
  @IsArray()
  @IsString({ each: true })
  gradeIds!: string[];
}
