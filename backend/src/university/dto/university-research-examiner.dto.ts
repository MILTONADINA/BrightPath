import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsUUID } from 'class-validator';

/** Body for POST /university/research/:id/examiners (FR-012 / FR-013). */
export class AppointExaminerDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Examiner being appointed', format: 'uuid' })
  @IsUUID()
  examiner_id!: string;

  @ApiProperty({
    description: 'Whether the examiner is external to the school',
  })
  @IsBoolean()
  external!: boolean;
}
