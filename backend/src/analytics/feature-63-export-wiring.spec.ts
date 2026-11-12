import { BadRequestException } from '@nestjs/common';
import { RecognitionDefinitionsController } from './recognition-definitions.controller';
import { RecognitionDefinitionsService } from './recognition-definitions.service';
import type { RecognitionDefinitionStore } from './recognition-definitions.service';
import {
  IndicatorDefinitionFacts,
  SourceReading,
} from './participation-indicator.helper';
import {
  IndicatorScope,
  ParticipationIndicatorStore,
  ParticipationIndicatorsService,
} from './participation-indicators.service';

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const SCOPE: IndicatorScope = { tenantId: TENANT, organizationId: ORG };
const NOW = new Date('2026-11-10T09:00:00Z');

/**
 * Wiring proof for the feature-63 helpers that the services and routes now
 * call: the FR-004 field allowlist inside the indicator read, and the FR-008
 * activation-flag refusal inside the definition create route.
 */
describe('feature-63 export wiring', () => {
  describe('FR-004 indicator rows leave the service only through the allowlist', () => {
    const definition: IndicatorDefinitionFacts = {
      id: 'd0000000-0000-4000-8000-000000000001',
      code: 'PARTICIPATION_COUNTS',
      version: 1,
      inputs: ['forum_posts'],
      windowDays: 31,
      formulaRef: 'raw_count_sum',
      permittedUse: 'staff_review_only',
      approvedBy: '40000000-0000-4000-8000-000000000009',
      effectiveFrom: new Date('2026-09-01T00:00:00Z'),
      effectiveTo: null,
    };

    const store: ParticipationIndicatorStore = {
      isStaffAssignedToClass: async () => true,
      collectionAvailability: async () => 'ACTIVE',
      findDefinition: async () => definition,
      findClassLearnerIds: async (_scope, _classId, cursor) =>
        cursor === null ? ['s1'] : [],
      readSource: async (): Promise<SourceReading> => ({
        status: 'PRESENT',
        count: 4,
      }),
      saveIndicatorValue: async () => 'v1',
    };

    it('FR-004: every returned indicator row key is on the allowlist', async () => {
      const page = await new ParticipationIndicatorsService(
        store,
      ).readClassIndicators(
        SCOPE,
        '40000000-0000-4000-8000-000000000001',
        {
          classId: '90000000-0000-4000-8000-000000000001',
          definitionId: definition.id,
          from: new Date('2026-10-01T00:00:00Z'),
          to: new Date('2026-11-01T00:00:00Z'),
          limit: 10,
          cursor: null,
        },
        NOW,
      );
      expect(page.rows).toHaveLength(1);
      expect(Object.keys(page.rows[0]).sort()).toEqual(
        [
          'completeness',
          'definitionId',
          'status',
          'studentId',
          'value',
          'valueId',
          'version',
          'windowEnd',
          'windowStart',
        ].sort(),
      );
      expect(page.rows[0].value).toBe(4);
    });
  });

  describe('FR-008 an activation flag in the raw body never creates a publishable definition', () => {
    const body = {
      code: 'reading-champion',
      criteria: { minimumBooks: 5 },
      criteriaKind: 'milestone',
      audience: 'learner_and_authorised_staff',
      altText: 'Gold badge with an open book',
      correctionRule: 'corrections append a new version',
      consentRef: 'consent-2026-term1',
      effectiveFrom: new Date('2026-11-01T00:00:00Z'),
    };

    function build() {
      const insertDefinition = jest.fn().mockResolvedValue(undefined);
      const recognitionStore: RecognitionDefinitionStore = {
        insertDefinition,
        findDefinition: jest.fn().mockResolvedValue(null),
        approveDefinition: jest.fn().mockResolvedValue(false),
      };
      const controller = new RecognitionDefinitionsController(
        new RecognitionDefinitionsService(recognitionStore),
      );
      return { controller, insertDefinition };
    }

    const grants = {
      'recognition.definition.author': {
        tenantWide: false,
        organizationIds: ['school-a'],
      },
    };

    it('FR-008: is_public in the raw body is refused before any write', async () => {
      const { controller, insertDefinition } = build();
      const req = {
        user: { sub: 'creator-1', tenant_id: 'tenant-1' },
        capabilityGrants: grants,
        body: { ...body, is_public: true },
      } as never;
      await expect(
        controller.createDefinition(body as never, req),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(insertDefinition).not.toHaveBeenCalled();
    });

    it('FR-008: a body without activation flags still creates an unapproved definition', async () => {
      const { controller, insertDefinition } = build();
      const req = {
        user: { sub: 'creator-1', tenant_id: 'tenant-1' },
        capabilityGrants: grants,
        body,
      } as never;
      const out = await controller.createDefinition(body as never, req);
      expect(out.versionNo).toBe(1);
      expect(insertDefinition).toHaveBeenCalledTimes(1);
    });
  });
});
