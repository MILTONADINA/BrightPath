import {
  IsString,
  IsOptional,
  IsObject,
  IsDateString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateDelegationDto {
  @ApiProperty({
    description: 'User ID of the delegate (person receiving delegation)',
    format: 'uuid',
  })
  @IsUUID()
  delegate_id!: string;

  @ApiProperty({
    description: 'Permission scope object defining what is delegated',
  })
  @IsObject()
  permission_scope!: object;

  @ApiPropertyOptional({ description: 'Delegation start date (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  start_date?: string;

  @ApiPropertyOptional({ description: 'Delegation end date (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  end_date?: string;

  @ApiPropertyOptional({ description: 'Reason for the delegation' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
