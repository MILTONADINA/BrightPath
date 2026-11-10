import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class SyncIntentStatusParamsDto {
  @ApiProperty({ format: 'uuid', description: 'Client intent id to look up' })
  @IsUUID('all')
  intentId!: string;
}
