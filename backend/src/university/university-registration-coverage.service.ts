import { Injectable } from '@nestjs/common';
import {
  classifyRegistrationCoverage,
  type RegistrationCoverageFamily,
  type RegistrationCoverageResult,
} from '../academic/tertiary-registration.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { ClassifyRegistrationCoverageDto } from './dto/tertiary-registration-coverage.dto';

/**
 * UniversityRegistrationCoverageService — FR-001 / US-88.1 classification control.
 * Evaluates a registration proposal's coverage claims against its independent
 * mappings. It reads and writes nothing: the result is returned to the caller and
 * carries no registration, timetable, attendance, progression or examination effect.
 * The caller context is still required (tenant + actor) so the route stays inside
 * the authenticated university boundary.
 */
@Injectable()
export class UniversityRegistrationCoverageService {
  classify(
    _context: UniversityAuthorizationContext,
    dto: ClassifyRegistrationCoverageDto,
  ): RegistrationCoverageResult {
    const mappings: Partial<Record<RegistrationCoverageFamily, boolean>> = {};
    const proposed: Partial<Record<RegistrationCoverageFamily, boolean>> =
      dto.mappings ?? {};
    for (const [family, value] of Object.entries(proposed)) {
      if (value !== undefined) {
        mappings[family as RegistrationCoverageFamily] = value;
      }
    }
    return classifyRegistrationCoverage({
      approved: dto.approved,
      claims: dto.claims,
      mappings,
    });
  }
}
