import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsIn, MaxLength } from 'class-validator';

export class RegisterDeviceTokenDto {
  @ApiProperty({ description: 'FCM device token' })
  @IsString()
  @MaxLength(255)
  token!: string;

  @ApiProperty({
    description: 'Device platform',
    enum: ['android', 'ios', 'web'],
  })
  @IsString()
  @IsIn(['android', 'ios', 'web'])
  platform!: 'android' | 'ios' | 'web';
}

export class UnregisterDeviceTokenDto {
  @ApiProperty({ description: 'FCM device token to remove' })
  @IsString()
  @MaxLength(255)
  token!: string;
}
