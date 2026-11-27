import { ApiProperty } from '@nestjs/swagger';

export class CreateInvitationResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiProperty({ description: 'Identifier of the pending invitation' })
  invitation_id!: string;

  @ApiProperty({
    description:
      'Email address the invitation was sent to. The acceptance token is delivered only by the invitation email and is never returned by the API (INV-SEC-005).',
  })
  recipient_email!: string;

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
