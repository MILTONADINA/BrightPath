import { MATERIAL_VISIBILITIES } from './dto/create-course-material.dto';

export type MaterialVisibility = (typeof MATERIAL_VISIBILITIES)[number];

/**
 * The one response vocabulary for `course_materials.visibility`:
 * public | students_only | draft. A row written before the vocabulary was
 * closed (the academic writer stored 'private' for an unpublished material)
 * is never students-visible, so it is reported as the draft it is; a null or
 * unrecognised value keeps the long-standing students_only default.
 */
export function normalizeMaterialVisibility(
  value: string | null | undefined,
): MaterialVisibility {
  if (value === 'private') return 'draft';
  return (MATERIAL_VISIBILITIES as readonly string[]).includes(value ?? '')
    ? (value as MaterialVisibility)
    : 'students_only';
}
