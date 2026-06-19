import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class ToggleGatewayDto {
  @ApiProperty({ description: 'Whether the gateway should be active' })
  @IsBoolean()
  enabled!: boolean;
}
