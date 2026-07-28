import { BadRequestException } from '@nestjs/common';

export type SectionPlacement = {
  id: string;
  grade_level_id: string | null;
  academic_year_id: string | null;
};

export type RequestedPlacement = {
  classSectionId: string;
  gradeLevelId?: string;
  academicYearId?: string;
};

/**
 * A section, grade, and year can each belong to the tenant yet describe three
 * different placements. Persisting that tuple puts the student on one roster
 * while grade/year reports and fee selection use unrelated values.
 */
export function assertPlacementCoherence(
  sections: SectionPlacement[],
  placements: RequestedPlacement[],
): void {
  const byId = new Map(sections.map((section) => [section.id, section]));
  for (const placement of placements) {
    const section = byId.get(placement.classSectionId);
    if (!section) continue; // The ownership guard reports the missing section.
    if (
      section.grade_level_id != null &&
      placement.gradeLevelId !== undefined &&
      section.grade_level_id !== placement.gradeLevelId
    ) {
      throw new BadRequestException(
        'Class section does not belong to the supplied grade level',
      );
    }
    if (
      section.academic_year_id != null &&
      placement.academicYearId !== undefined &&
      section.academic_year_id !== placement.academicYearId
    ) {
      throw new BadRequestException(
        'Class section does not belong to the supplied academic year',
      );
    }
  }
}
