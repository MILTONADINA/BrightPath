import { BadRequestException } from '@nestjs/common';
import { PromotionResult } from './enrollment-promotion-partition';

export function assertPromotionChangesSection(
  fromClassSectionId: string,
  toClassSectionId: string,
): void {
  // Promoting a section into itself would complete every source row and mint
  // replacement rows in the same roster, fabricating a promotion history.
  if (fromClassSectionId === toClassSectionId) {
    throw new BadRequestException(
      'Source and target class sections must differ',
    );
  }
}

export function excludeTargetSectionEnrollments<
  T extends { id: string; class_section_id: string },
>(eligible: T[], toClassSectionId: string, results: PromotionResult[]): T[] {
  // batchPromote accepts ids from arbitrary sections. A row already in the
  // target must remain active, not be completed and replaced in-place.
  const alreadyInTarget = eligible.filter(
    (e) => e.class_section_id === toClassSectionId,
  );
  results.push(
    ...alreadyInTarget.map((e) => ({
      enrollmentId: e.id,
      success: false,
      error: 'Already enrolled in target section',
    })),
  );
  return eligible.filter((e) => e.class_section_id !== toClassSectionId);
}
