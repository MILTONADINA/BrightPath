import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/** Route a received complaint to a restricted reviewer (feature-16 FR-010). */
export class RouteEmploymentComplaintDto {
  @ApiProperty({
    description:
      'Client-generated intent id; a replay returns the same routing',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description:
      'Staff member of the same school who reviews the case. Must not be the complainant.',
  })
  @IsUUID()
  reviewer_staff_id!: string;
}
