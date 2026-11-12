import { ApiProperty } from '@nestjs/swagger';

/** Feature 53 FR-001 / FR-006: a signup intent read by its resume token. */
export class ApiDtoErrorsSignupIntentResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'email' })
  email!: string;

  @ApiProperty()
  full_name!: string;

  @ApiProperty()
  choice!: string;

  @ApiProperty({ description: 'The resume token the caller presented' })
  token!: string;

  @ApiProperty({ example: 'pending' })
  status!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  expires_at!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}
