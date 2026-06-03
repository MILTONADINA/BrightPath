import { IsOptional, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TransferEnrollmentDto {
  @ApiProperty({
    description: 'Target class section identifier',
    format: 'uuid',
  })
  @IsUUID()
  newClassSectionId!: string;

  @ApiPropertyOptional({
    description: 'Target grade level identifier',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  newGradeLevelId?: string;
}
