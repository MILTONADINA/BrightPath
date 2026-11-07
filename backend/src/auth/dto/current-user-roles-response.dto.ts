import { ApiProperty } from '@nestjs/swagger';
import { APP_ROLES } from '../app-roles';

export class CurrentUserRolesResponseDto {
  // Published as the named `AppRole` schema so clients (Flutter, via
  // packages/dart-sdk) consume the canonical role vocabulary, not a copy.
  @ApiProperty({
    type: [String],
    enum: Object.values(APP_ROLES),
    enumName: 'AppRole',
    description: 'Effective role names',
  })
  roles!: string[];

  @ApiProperty({
    description:
      'Opaque version of role, profile-scope, and student/family authority',
    example: `v1:${'0'.repeat(64)}`,
    pattern: '^v1:[0-9a-f]{64}$',
  })
  authorityVersion!: string;
}
