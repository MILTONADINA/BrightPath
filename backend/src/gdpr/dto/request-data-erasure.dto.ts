import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RequestDataErasureDto {
  @ApiProperty({ description: 'User identifier', format: 'uuid' })
  @IsUUID()
  userId!: string;

  @ApiProperty({
    description:
      'ERASURE rights case for this person that the school has decided GRANTED or PARTIAL and is fulfilling. ' +
      'Attendance, grades and financial records are always retained.',
    format: 'uuid',
  })
  @IsUUID()
  caseId!: string;

  @ApiPropertyOptional({
    description: 'Reason for data erasure request',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}
