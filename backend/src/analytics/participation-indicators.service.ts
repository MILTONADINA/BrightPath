import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import {
  INDICATOR_PAGE_MAX,
  IndicatorDefinitionFacts,
  IndicatorValue,
  ParticipationSource,
  SourceReading,
  assertUsableDefinition,
  buildIndicatorValue,
} from './participation-indicator.helper';
import {
  AnalyticsFieldDenialCounter,
  CollectionAvailability,
  PARTICIPATION_COLLECTION,
  assertAnalyticsResponseShape,
  assertCollectionActive,
  collectAllowlistedFields,
} from './lms-analytics-policy-guard.helper';
import { INDICATOR_VALUE_ALLOWLIST } from './lms-analytics-recognition.helper';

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
  ): Promise<string>;
}

export const PARTICIPATION_INDICATOR_STORE = Symbol(
  'PARTICIPATION_INDICATOR_STORE',
);

@Injectable()
export class ParticipationIndicatorsService {
  /** FR-004: counts non-allowlisted fields refused from indicator rows. */
  private readonly denials = new AnalyticsFieldDenialCounter();

  constructor(
    @Inject(PARTICIPATION_INDICATOR_STORE)
    private readonly store: ParticipationIndicatorStore,
  ) {}

  /**
   * Returns each learner's value for one approved definition, with the
   * definition id, version, window and completeness block (FR-001). Unknown
   * or unassigned classes answer NotFound so existence is not leaked.
   */
  async readClassIndicators(
    scope: IndicatorScope,
    actorId: string,
    query: IndicatorQuery,
    now: Date,
  ): Promise<IndicatorPage> {
    if (query.limit < 1 || query.limit > INDICATOR_PAGE_MAX) {
      throw new BadRequestException({ code: 'ANALYTICS.PAGE.LIMIT_INVALID' });
    }
    if (query.to <= query.from) {
      throw new BadRequestException({ code: 'ANALYTICS.WINDOW.INVALID' });
    }
    const assigned = await this.store.isStaffAssignedToClass(
      scope,
      actorId,
      query.classId,
    );
    if (!assigned) {
      throw new NotFoundException({ code: 'ANALYTICS.CLASS.NOT_FOUND' });
    }
    // FR-004: a withdrawn or unconfigured collection stops before any read or write.
    assertCollectionActive(
      await this.store.collectionAvailability(scope, PARTICIPATION_COLLECTION),
    );
    const found = await this.store.findDefinition(scope, query.definitionId);
    if (!found) {
      throw new NotFoundException({ code: 'ANALYTICS.DEFINITION.NOT_FOUND' });
    }
    const definition = assertUsableDefinition(found, now);
    const window = { start: query.from, end: query.to };

    const ids = await this.store.findClassLearnerIds(
      scope,
      query.classId,
      query.cursor,
      query.limit + 1,
    );
    const pageIds = ids.slice(0, query.limit);
    const rows: IndicatorRow[] = [];
    for (const studentId of pageIds) {
      const readings: Partial<Record<ParticipationSource, SourceReading>> = {};
      for (const input of definition.inputs) {
        const source = input as ParticipationSource;
        readings[source] = await this.store.readSource(
          scope,
          studentId,
          source,
          window,
        );
      }
      const value = buildIndicatorValue(definition, window, readings);
      const valueId = await this.store.saveIndicatorValue(scope, {
        definitionId: definition.id,
        studentId,
        windowStart: window.start,
        windowEnd: window.end,
        value: value.value,
        completeness: value.completeness,
      });
      // FR-004: every field must pass the allowlist, or the row is refused.
      const row = { ...value, valueId, studentId };
      const kept = collectAllowlistedFields(
        'participation.indicators',
        row,
        INDICATOR_VALUE_ALLOWLIST,
        { withdrawn: false },
        this.denials,
      );
      if (Object.keys(kept).length !== Object.keys(row).length) {
        throw new InternalServerErrorException({
          code: 'ANALYTICS.FIELD.DENIED',
          surface: 'participation.indicators',
        });
      }
      rows.push(row);
    }
    const page: IndicatorPage = {
      rows,
      nextCursor: ids.length > query.limit ? pageIds[pageIds.length - 1] : null,
    };
    return assertAnalyticsResponseShape(page, 'participation.indicators');
  }
}
