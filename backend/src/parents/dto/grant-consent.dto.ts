import { IsBoolean, IsString, IsUUID, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

// Swagger otherwise published the generic consents type/version body here and
// omitted this parent route's required studentId/granted fields.
export class ParentGrantConsentDto {
  @ApiProperty({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  studentId!: string;

  @ApiProperty({ description: 'Type of consent being granted', maxLength: 100 })
  @IsString()
  @MaxLength(100)
  consentType!: string;

  @ApiProperty({ description: 'Whether consent is granted or revoked' })
  @IsBoolean()
  granted!: boolean;
}
