import {
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import {
  IndicatorValue,
  ParticipationSource,
  SourceReading,
  assertUsableDefinition,
  buildIndicatorValue,
} from './participation-indicator.helper';
import {
  AnalyticsFieldDenialCounter,
  PARTICIPATION_COLLECTION,
  assertAnalyticsResponseShape,
  assertCollectionActive,
  collectAllowlistedFields,
} from './lms-analytics-policy-guard.helper';
import {
  IndicatorWriteGate,
  saveInOrder,
} from './participation-indicator-write.gate';
import { INDICATOR_VALUE_ALLOWLIST } from './lms-analytics-recognition.helper';
import { assertIndicatorQuery } from './participation-indicator-query.helper';

import type {
  IndicatorPage,
  IndicatorQuery,
  IndicatorRow,
  IndicatorScope,
  ParticipationIndicatorStore,
} from './participation-indicator.store-port';

export type {
  IndicatorPage,
  IndicatorQuery,
  IndicatorRow,
  IndicatorScope,
  ParticipationIndicatorStore,
} from './participation-indicator.store-port';

export const PARTICIPATION_INDICATOR_STORE = Symbol(
  'PARTICIPATION_INDICATOR_STORE',
);

@Injectable()
export class ParticipationIndicatorsService {
  /** FR-004: counts non-allowlisted fields refused from indicator rows. */
  readonly denials = new AnalyticsFieldDenialCounter();

  constructor(
    @Inject(PARTICIPATION_INDICATOR_STORE)
    private readonly store: ParticipationIndicatorStore,
    // The module binds the gate that reads the grant again; a bare unit
    // construction saves directly.
    private readonly gate: IndicatorWriteGate = {
      save: (scope, _writer, rows, into) => saveInOrder(into, scope, rows),
    },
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
    sessionId: string | null = null,
  ): Promise<IndicatorPage> {
    assertIndicatorQuery(query, this.denials);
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
    const values: IndicatorValue[] = [];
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
      values.push(buildIndicatorValue(definition, window, readings));
    }
    const valueIds = await this.gate.save(
      scope,
      { actorId, sessionId },
      values.map((value, at) => ({
        definitionId: definition.id,
        studentId: pageIds[at],
        windowStart: window.start,
        windowEnd: window.end,
        value: value.value,
        completeness: value.completeness,
      })),
      this.store,
    );
    const rows: IndicatorRow[] = [];
    for (const [at, value] of values.entries()) {
      const row = { ...value, valueId: valueIds[at], studentId: pageIds[at] };
      // FR-004: every field must pass the allowlist, or the row is refused.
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
