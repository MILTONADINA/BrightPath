import {
  ConflictException,
  ForbiddenException,
  Logger,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';

export const QUALIFICATION_FAMILIES = [
  'staff_research_qualification',
  'supervisor_conflict',
  'lecturer_qualification',
  'delivery_provider',
  'achievement',
  'prerequisite_waiver',
] as const;
export type QualificationFamily = (typeof QUALIFICATION_FAMILIES)[number];
export type QualificationState =
  'accepted' | 'rejected' | 'revoked' | 'declared' | 'clear' | 'conflict';
export interface QualificationScope {
  tenant_id: string;
  organization_id: string;
}
export interface Provenance {
  reference: string;
  version: string;
  recorded_from: string;
}
export interface PolicyInput {
  family: QualificationFamily;
  programme_id: string;
  version: number;
  supersedes_id: string | null;
  codes: string[];
  effective_from: Date;
  effective_to: Date;
  reason: string;
  evidence: Provenance[];
  intent_id: string;
}
/** A publication names the draft another approver wrote. */
export type PublishPolicyInput = PolicyInput & { draft_id: string };

/** What the publisher must restate exactly as it was drafted. */
export function reviewedContent(policy: {
  family: string;
  programme_id: string;
  version: number;
  supersedes_id: string | null;
  codes: string[];
  effective_from: Date;
  effective_to: Date;
}): string {
  return canonical({
    family: policy.family,
    programme_id: policy.programme_id,
    version: policy.version,
    supersedes_id: policy.supersedes_id,
    codes: policy.codes,
    // Spelled out: a date from another realm is not `instanceof Date`.
    effective_from: policy.effective_from.toISOString(),
    effective_to: policy.effective_to.toISOString(),
  });
}
export interface FactInput {
  family: QualificationFamily;
  programme_id: string;
  subject_id: string;
  criterion: string;
  purpose: 'supervision' | 'examination' | 'academic';
  related_person_id: string | null;
  version: number;
  supersedes_id: string | null;
  policy_id: string;
  declaration_id: string | null;
  state: QualificationState;
  effective_from: Date;
  effective_to: Date;
  reason: string;
  evidence: Provenance[];
  details: Prisma.InputJsonObject;
  intent_id: string;
}

export function refuse(code: string): never {
  new Logger('UniversityQualifications').warn(
    JSON.stringify({ event: 'qualification_refused', code }),
  );
  throw new UnprocessableEntityException({
    code,
    message:
      'Not available until the institution supplies the required current policy or evidence.',
  });
}
export function denied(): never {
  new Logger('UniversityQualifications').warn(
    JSON.stringify({
      event: 'qualification_authorization_denied',
      code: 'QUALIFICATION_NAMED_APPROVER_REQUIRED',
    }),
  );
  throw new ForbiddenException({
    code: 'QUALIFICATION_NAMED_APPROVER_REQUIRED',
  });
}
export function conflict(): never {
  throw new ConflictException({
    code: 'QUALIFICATION_VERSION_OR_INTENT_CONFLICT',
  });
}
export function assertWindow(from: Date, to: Date): void {
  if (
    !Number.isFinite(from.getTime()) ||
    !Number.isFinite(to.getTime()) ||
    to <= from
  )
    refuse('QUALIFICATION_WINDOW_INVALID');
}
export function assertEvidence(reason: string, evidence: Provenance[]): void {
  if (
    !reason.trim() ||
    evidence.length === 0 ||
    evidence.length > 100 ||
    evidence.some(
      (e) =>
        !e.reference.trim() || !e.version.trim() || !e.recorded_from.trim(),
    )
  )
    refuse('QUALIFICATION_PROVENANCE_REQUIRED');
}
/** Canonical comparison retains every caller field, without a crypto inventory dependency. */
export function canonical(value: unknown): string {
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object')
    return (
      '{' +
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => JSON.stringify(k) + ':' + canonical(v))
        .join(',') +
      '}'
    );
  return JSON.stringify(value);
}
