import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/** Delete a clinic visit. The client intent id binds the delete (FR-011). */
export class DeleteClinicVisitQueryDto {
  @ApiProperty({
    description:
      'Client intent id (FR-011). A replay with the same intent confirms the same delete; a reused intent for another write is refused.',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}
