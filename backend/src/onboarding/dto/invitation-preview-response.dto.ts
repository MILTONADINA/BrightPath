import { ApiProperty } from '@nestjs/swagger';

export class InvitationPreviewResponseDto {
  @ApiProperty()
  username!: string;

  @ApiProperty()
  display_name!: string;

  @ApiProperty({ type: String, nullable: true })
  email!: string | null;

  @ApiProperty()
  role!: string;

  @ApiProperty({ example: 'pending' })
  status!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  expires_at!: Date;
}

export class InvitationLookupErrorResponseDto {
  @ApiProperty()
  error!: string;
}
