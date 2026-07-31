import { ApiProperty } from '@nestjs/swagger';

export class CreateInvitationResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ description: 'Identifier of the pending invitation' })
  invitation_id!: string;

  @ApiProperty({
    description:
      'Secure link where the invited user creates their account password',
  })
  invitation_url!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  expires_at!: Date;

  @ApiProperty({
    description: 'Whether the invitation email was delivered',
  })
  notification_sent!: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Email delivery error, when delivery was unsuccessful',
  })
  notification_error!: string | null;
}
