import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  ADMITTED_SCHEMA_VARIANTS,
  assertLevelCodesUnique,
  LevelInstitutionType,
  resolveAdmittedSchemaVariant,
} from './academic-level-version.helper';
import { academicRequestDigest } from './academic-version-intent.helper';

export interface LevelRowInput {
  code: string;
  name: string;
}

export interface LevelRowData {
  ordinal: number;
  code: string;
  code_normalized: string;
  name: string;
}

/**
 * Level rows keep the order they were submitted in. Codes are compared after
 * NFC normalisation, trim and case folding, and a duplicate is refused before any
 * write (BP-ACADEMIC-LEVEL-AC-001).
 */
export function normalizeLevelRows(
  levels: readonly LevelRowInput[],
): LevelRowData[] {
  const codes = levels.map((level) => level.code.normalize('NFC').trim());
  assertLevelCodesUnique(codes);
  return levels.map((level, index) => {
    const code = codes[index];
    return {
      ordinal: index + 1,
      code,
      code_normalized: code.toUpperCase(),
      name: level.name.normalize('NFC').trim(),
    };
  });
}

/**
 * Only an admitted schema variant for the same institution type may configure a
 * structure (FR-009). The catalogue is empty until LB-07 admits one, so any
 * requested variant answers 422 and nothing is stored.
 */
export function assertSchemaVariantAdmitted(
  institutionType: LevelInstitutionType,
  schemaVariantId: string | undefined,
): void {
  if (schemaVariantId === undefined) return;
  resolveAdmittedSchemaVariant(
    ADMITTED_SCHEMA_VARIANTS,
    institutionType,
    schemaVariantId,
  );
}

/**
 * A new version keeps its predecessor's institution type. Changing the type
 * would reinterpret every historical label, so the request is refused (422).
 */
export function assertInstitutionTypeUnchanged(
  headInstitutionType: string,
  requested: string | undefined,
): void {
  if (requested !== undefined && requested !== headInstitutionType) {
    throw new UnprocessableEntityException(
      'Institution type cannot change between level structure versions',
    );
  }
}

export function assertNoStructureForSchool(head: unknown): void {
  if (head) {
    throw new ConflictException(
      'This school already has a level structure; supersede it instead',
    );
  }
}

export function levelStructureDigest(input: {
  operation: 'create' | 'supersede';
  actor_user_id: string;
  structure_id?: string;
  organization_id: string;
  institution_type: string;
  effective_from: string;
  levels: readonly LevelRowData[];
}): string {
  return academicRequestDigest({
    kind: 'academic.level_structure',
    ...input,
    levels: input.levels.map((level) => ({
      ordinal: level.ordinal,
      code_normalized: level.code_normalized,
      name: level.name,
    })),
  });
}
