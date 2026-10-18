import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/**
 * A client may identify a server-owned import job, but may never author its
 * outcome. Counts and type are derived from the completed durable job result.
 */
export class ImportLogDto {
  @ApiProperty({
    description: 'Server-issued durable import job ID',
    format: 'uuid',
  })
  @IsUUID()
  job_id!: string;
}
