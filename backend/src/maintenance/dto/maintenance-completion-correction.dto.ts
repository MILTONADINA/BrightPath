import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { CompleteWorkOrderDto } from './maintenance-completion.dto';

/**
 * FR-006 (BP-BLUEPRINT-0752-001): a correction carries the same body as a
 * completion plus the completion it supersedes. It appends a new completion
 * row; the original row and its acceptance are never changed.
 */
export class MaintenanceCompletionCorrectionDto extends CompleteWorkOrderDto {
  @ApiProperty({
    format: 'uuid',
    description: 'The completion this correction supersedes (latest in chain)',
  })
  @IsUUID()
  supersedesCompletionId!: string;
}
