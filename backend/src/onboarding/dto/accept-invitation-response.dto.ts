import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AcceptInvitationResponseDto {
  @ApiProperty()
  success!: boolean;

  @ApiPropertyOptional({
    description: 'Reason the invitation could not be accepted',
  })
  error?: string;
}
