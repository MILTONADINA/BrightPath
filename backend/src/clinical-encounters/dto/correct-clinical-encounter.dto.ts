import { OmitType } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { UpdateClinicVisitDto } from '../../clinic-visits/dto/update-clinic-visit.dto';

/**
 * Correct a clinical encounter (US-07.2). `base_version` is the version the
 * author read; a correction made against any other version is refused so two
 * authors never overwrite each other silently. `student_id` and `id` are not
 * correctable: the learner and identity of an encounter never change.
 */
export class CorrectClinicalEncounterDto extends OmitType(
  UpdateClinicVisitDto,
  ['id', 'student_id', 'visit_date', 'visit_time'] as const,
) {
  @ApiProperty({
    description: 'Encounter version the correction was made against',
    minimum: 1,
    maximum: 1000000,
  })
  @IsInt()
  @Min(1)
  @Max(1000000)
  base_version!: number;

  @ApiProperty({
    description: 'Attributable reason for the correction',
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ format: 'uuid', description: 'Client intent id for replay' })
  @IsUUID()
  intent_id!: string;
}
