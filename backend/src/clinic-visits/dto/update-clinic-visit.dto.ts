import { PartialType } from '@nestjs/swagger';
import { CreateClinicVisitDto } from './create-clinic-visit.dto';

/**
 * Update a clinic visit. All fields optional; `student_id` may be patched too
 * but tenant scoping is enforced server-side so the record can never move
 * across tenants.
 */
export class UpdateClinicVisitDto extends PartialType(CreateClinicVisitDto) {}
