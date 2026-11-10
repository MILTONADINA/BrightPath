import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SyncRetainedReportParamsDto {
  @ApiProperty({
    description: 'Retained report id (FR-005)',
    format: 'uuid',
  })
  @IsUUID()
  reportId!: string;
}
