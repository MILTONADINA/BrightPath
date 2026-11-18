import { ApiProperty } from '@nestjs/swagger';

/**
 * Feature 53 FR-001 / FR-006: the response DTOs of the small auth operations.
 * The ResponseInterceptor projects each success body onto exactly these keys
 * (see response-projection.ts), so a field a handler adds later never reaches
 * the client until it is declared here and regenerated into the clients.
 */
export class ApiDtoErrorsSuccessResponseDto {
  @ApiProperty({ description: 'True when the operation took effect' })
  success!: boolean;
}

export class ApiDtoErrorsSuccessMessageResponseDto {
  @ApiProperty({ description: 'True when the operation took effect' })
  success!: boolean;

  @ApiProperty({ description: 'Safe, constant outcome text' })
  message!: string;
}

export class ApiDtoErrorsPermissionCheckResponseDto {
  @ApiProperty({ description: 'Whether the action is permitted' })
  allowed!: boolean;

  @ApiProperty({
    type: [String],
    description: 'Role names the decision was evaluated against',
  })
  roles!: string[];
}

export class ApiDtoErrorsRolePermissionCheckResponseDto {
  @ApiProperty({ description: 'Whether the target user holds the permission' })
  allowed!: boolean;

  @ApiProperty({
    required: false,
    description: 'Constant denial reason; absent when allowed',
    example: 'Permission denied',
  })
  reason?: string;
}

export class ApiDtoErrorsDevAssignRoleResponseDto {
  @ApiProperty({ description: 'Always true on a 2xx response' })
  success!: boolean;

  @ApiProperty({ type: [String], description: 'Roles the caller now holds' })
  roles!: string[];

  @ApiProperty({ description: 'Safe outcome text' })
  message!: string;
}
