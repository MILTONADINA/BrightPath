import { ApiProperty, OmitType, PartialType } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { CreateClinicVisitDto } from './create-clinic-visit.dto';

/**
 * Update a clinic visit. All fields optional; `student_id` may be patched too
 * but tenant scoping is enforced server-side so the record can never move
 * across tenants. `intent_id` is required (FR-011) and is never optional here.
 */
export class UpdateClinicVisitDto extends PartialType(
  OmitType(CreateClinicVisitDto, ['intent_id'] as const),
) {
  @ApiProperty({
    description:
      'Client intent id (FR-011). Binds this update to one effect; a replay with the same intent returns the same visit.',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}
