import { ApiProperty } from '@nestjs/swagger';

/** Caller-applicable communication capability; excludes admin-only metadata. */
export class CommunicationOperationalPermissionResponseDto {
  @ApiProperty({ example: 'teacher' })
  role!: string;

  @ApiProperty({ example: 'email' })
  channel!: string;

  @ApiProperty()
  can_send!: boolean;

  @ApiProperty()
  can_broadcast!: boolean;

  @ApiProperty()
  requires_approval!: boolean;
}
