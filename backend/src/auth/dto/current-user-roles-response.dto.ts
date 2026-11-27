import { ApiProperty } from '@nestjs/swagger';

export class CurrentUserRolesResponseDto {
  @ApiProperty({ type: [String], description: 'Effective role names' })
  roles!: string[];

  @ApiProperty({
    description:
      'Opaque version of role, profile-scope, and student/family authority',
    example: `v1:${'0'.repeat(64)}`,
    pattern: '^v1:[0-9a-f]{64}$',
  })
  authorityVersion!: string;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description:
      'ADR-006 / BP-ACCOUNT-MULTITENANT-001: distinct leaf school organization ids at which this user holds a current (active, unrevoked, unexpired) school role grant in the session tenant; never a group root. May be empty; empty for an impersonated request.',
    example: [],
  })
  grant_schools!: string[];
}
