/** The types and the persistence port of the participation indicator read. */
import type { Prisma } from '@prisma/client';
import type { CollectionAvailability } from './lms-analytics-policy-guard.helper';
import type {
  IndicatorDefinitionFacts,
  IndicatorValue,
  ParticipationSource,
  SourceReading,
} from './participation-indicator.helper';

/** Tenant and school-leaf predicate; the class is checked on every read (FR-011). */
export interface IndicatorScope {
  tenantId: string;
  organizationId: string;
}

export interface IndicatorQuery {
  classId: string;
  definitionId: string;
  from: Date;
  to: Date;
  limit: number;
  cursor: string | null;
  requestedFields?: readonly string[];
}

export interface IndicatorRow extends IndicatorValue {
  valueId: string;
  studentId: string;
}

export interface IndicatorPage {
  rows: IndicatorRow[];
  nextCursor: string | null;
}

/**
 * Persistence port. Every method takes the scope and must predicate tenant_id
 * and organization_id. `isStaffAssignedToClass` is the staff-assignment check:
 * a teacher sees a class only with a current assignment.
 */
export interface ParticipationIndicatorStore {
  isStaffAssignedToClass(
    scope: IndicatorScope,
    actorId: string,
    classId: string,
  ): Promise<boolean>;
  /** FR-004 / LB-07: the school's collection state (no default when unconfigured). */
  collectionAvailability(
    scope: IndicatorScope,
    collectionCode: string,
  ): Promise<CollectionAvailability>;
  findDefinition(
    scope: IndicatorScope,
    definitionId: string,
  ): Promise<IndicatorDefinitionFacts | null>;
  /** Keyset page of learner ids in the class, ordered by id, after `cursor`. */
  findClassLearnerIds(
    scope: IndicatorScope,
    classId: string,
    cursor: string | null,
    limit: number,
  ): Promise<string[]>;
  readSource(
    scope: IndicatorScope,
    studentId: string,
    source: ParticipationSource,
    window: { start: Date; end: Date },
  ): Promise<SourceReading>;
  /** Inserts the value once per (definition, student, window) and returns its id. */
  saveIndicatorValue(
    scope: IndicatorScope,
    row: {
      definitionId: string;
      studentId: string;
      windowStart: Date;
      windowEnd: Date;
      value: number | null;
      completeness: IndicatorValue['completeness'];
    },
    tx?: Prisma.TransactionClient,
  ): Promise<string>;
}
