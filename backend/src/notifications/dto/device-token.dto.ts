import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsIn, MaxLength } from 'class-validator';

// Desktop (macos/windows/linux) are first-class Flutter native targets per
// CLAUDE.md. platform is a stored label only — push routes to every FCM token
// regardless (sendEachForMulticast), so accepting desktop values is safe and
// stops desktop token registration from 400-ing (silent no-push).
export const DEVICE_PLATFORMS = [
  'android',
  'ios',
  'web',
  'macos',
  'windows',
  'linux',
] as const;
export type DevicePlatform = (typeof DEVICE_PLATFORMS)[number];

export class RegisterDeviceTokenDto {
  @ApiProperty({ description: 'FCM device token' })
  @IsString()
  @MaxLength(255)
  token!: string;

  @ApiProperty({
    description: 'Device platform',
    enum: DEVICE_PLATFORMS,
  })
  @IsString()
  @IsIn(DEVICE_PLATFORMS)
  platform!: DevicePlatform;
}

export class UnregisterDeviceTokenDto {
  @ApiProperty({ description: 'FCM device token to remove' })
  @IsString()
  @MaxLength(255)
  token!: string;
}
