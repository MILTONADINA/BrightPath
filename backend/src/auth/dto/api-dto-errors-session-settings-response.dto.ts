import { ApiProperty } from '@nestjs/swagger';
import { UpdateSessionSettingsDto } from './auth.dto';

/**
 * Feature 53 FR-006: the ONLY body PATCH /auth/session-settings returns. The
 * ResponseInterceptor projects onto these keys, so nothing a service adds
 * beyond them reaches the client.
 */
export class ApiDtoErrorsSessionSettingsResponseDto {
  @ApiProperty({ description: 'Always true on a 2xx response', example: true })
  success!: boolean;

  @ApiProperty({
    type: () => UpdateSessionSettingsDto,
    description: 'The session settings that were persisted',
  })
  settings!: UpdateSessionSettingsDto;
}
