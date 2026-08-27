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
}
