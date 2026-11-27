import type { PrismaService } from '../prisma/prisma.service';
import type { GradeRange } from './grades-scale.helper';
import type {
  GradingScaleSpec,
  ScaleBandSpec,
} from './grading-scale-intervals.helper';

/**
 * FR-010 / FR-005 (BP-BLUEPRINT-0583-001, BP-BLUEPRINT-0581-001), CTO 08:34: a GPA
 * projection takes its letter points from the versioned grading scale in force, never
 * from the legacy grading_systems.grade_ranges. A course result stores a letter and no
 * marks, so a band's label is the letter it grades. A label that two bands share is
 * dropped: that letter is then unmapped and the projection refuses it
 * (GPA.SCALE.UNMAPPED_GRADE) instead of guessing which band applies.
 */
export async function loadVersionedLetterScale(
  prisma: Pick<PrismaService, 'grading_scale_versions'>,
  tenantId: string,
): Promise<GradeRange[] | null> {
  const row = await prisma.grading_scale_versions.findFirst({
    where: { tenant_id: tenantId },
    orderBy: { version_no: 'desc' },
  });
  if (!row) return null;
  const spec = row.spec as unknown as GradingScaleSpec;
  return lettersFromBands(spec.bands);
}

/** Letter points from scale bands; a label shared by two bands is not a letter. */
export function lettersFromBands(bands: ScaleBandSpec[]): GradeRange[] {
  const counts = new Map<string, number>();
  for (const band of bands) {
    counts.set(band.label, (counts.get(band.label) ?? 0) + 1);
  }
  return bands
    .filter((band) => counts.get(band.label) === 1)
    .map((band) => ({ letter: band.label, points: Number(band.points) }));
}
