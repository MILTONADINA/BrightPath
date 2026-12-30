import {
  ConflictException,
  Logger,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { ApproverFamily } from '../../approver-grants/approver-families';

/** Feature 88: J150, J155, J156 and J151 records. A closed list. */
export const QUALIFICATION_FAMILIES = [
  'lecturer_qualification',
  'delivery_provider',
  'achievement',
  'prerequisite_waiver',
] as const;
export type QualificationFamily = (typeof QUALIFICATION_FAMILIES)[number];
export const QUALIFICATION_STATES = [
  'accepted',
  'rejected',
  'revoked',
] as const;
export const SOURCE_KINDS = [
  'published_result',
  'transfer',
  'equivalency',
] as const;
export const GRADE_STATES = ['published', 'unpublished'] as const;

/** The school-named person who decides each family; no role or rank does. */
export const QUALIFICATION_APPROVERS: Readonly<
  Record<QualificationFamily, ApproverFamily>
> = {
  lecturer_qualification: 'university.qualification_verification',
  delivery_provider: 'university.provider_admission',
  achievement: 'university.prior_achievement',
  prerequisite_waiver: 'university.waivers',
};

export interface QualificationScope {
  tenant_id: string;
  organization_id: string;
}

export function refuse(code: string): never {
  new Logger('UniversityQualifications').warn(`qualification refused: ${code}`);
  throw new UnprocessableEntityException({
    code,
    message:
      'Not available until the institution supplies the required current policy or evidence.',
  });
}

export function conflict(): never {
  throw new ConflictException({
    code: 'QUALIFICATION_VERSION_OR_INTENT_CONFLICT',
    message: 'The record changed. Reload and try again.',
  });
}

/** A stable text form of a request, compared when an intent is replayed. */
export function canonical(value: unknown): string {
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}
