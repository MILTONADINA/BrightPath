import { IsString, IsOptional, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateDelegationDto {
  @ApiProperty({
    description: 'User ID of the delegate (person receiving delegation)',
  })
  @IsString()
  delegate_id!: string;

  @ApiProperty({
    description: 'Permission scope object defining what is delegated',
  })
  @IsObject()
  permission_scope!: object;

  @ApiPropertyOptional({ description: 'Delegation start date (ISO 8601)' })
  @IsOptional()
  @IsString()
  start_date?: string;

  @ApiPropertyOptional({ description: 'Delegation end date (ISO 8601)' })
  @IsOptional()
  @IsString()
  end_date?: string;

  @ApiPropertyOptional({ description: 'Reason for the delegation' })
  @IsOptional()
  @IsString()
  reason?: string;
}
