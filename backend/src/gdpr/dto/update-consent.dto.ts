import { IsBoolean } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateConsentDto {
  @ApiProperty({ description: 'Whether the consent is granted' })
  @IsBoolean()
  granted!: boolean;
}
