import { IsBoolean, IsString, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GrantConsentDto {
  @ApiProperty({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  studentId!: string;

  @ApiProperty({ description: 'Type of consent being granted' })
  @IsString()
  consentType!: string;

  @ApiProperty({ description: 'Whether consent is granted or revoked' })
  @IsBoolean()
  granted!: boolean;
}
