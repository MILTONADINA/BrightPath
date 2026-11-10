import {
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
  ConflictException,
} from '@nestjs/common';
import type { CapabilityScopedRequest } from './analytics-capability.guard';
import { PrismaService } from '../prisma/prisma.service';
import { Completeness } from './participation-indicator.helper';
import {
  SupportCueGenerationService,
  SupportCueGenerationStore,
  StoredIndicatorValue,
} from './support-cue-generation.service';
import { SupportCuesController } from './support-cues.controller';
import { SupportCuesPrismaStore } from './support-cues-prisma.store';
import { CueScope, SupportCueRow } from './support-cues.service';

/**
 * FR-005 / US-63.2 wiring: a support cue is generated from a stored partial
 * indicator value through the service and the POST route. Cases cover the
 * draft rule (partial only), idempotent replay, the school and reviewer
 * predicates, and the Prisma predicates the store sends to the database.
 */

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const OTHER_ORG = '70000000-0000-4000-8000-000000000002';
const STUDENT = 'a0000000-0000-4000-8000-000000000002';
const REVIEWER = '40000000-0000-4000-8000-000000000001';
const OUTSIDER = '40000000-0000-4000-8000-000000000009';
const VALUE = 'b0000000-0000-4000-8000-000000000001';
const VALUE_B = 'b0000000-0000-4000-8000-000000000002';
const VALUE_EMPTY = 'b0000000-0000-4000-8000-000000000003';
const INTENT = 'c0000000-0000-4000-8000-000000000001';
const INTENT_B = 'c0000000-0000-4000-8000-000000000002';
const SCOPE: CueScope = { tenantId: TENANT, organizationId: ORG };

const PARTIAL: Completeness = {
  present: ['submissions_on_time'],
  missing: ['forum_posts'],
  stale: [],
};
const COMPLETE: Completeness = {
  present: ['submissions_on_time', 'forum_posts'],
  missing: [],
  stale: [],
};
const NO_DATA: Completeness = {
  present: [],
  missing: ['submissions_on_time', 'forum_posts'],
  stale: [],
};

/** In-memory store that predicates tenant and leaf on every method, like the Prisma store. */
class ScopedGenerationStore implements SupportCueGenerationStore {
  cues: SupportCueRow[] = [];
  reads: string[] = [];
  values = new Map<
    string,
    StoredIndicatorValue & { tenantId: string; organizationId: string }
  >([
    [
      VALUE,
      {
        studentId: STUDENT,
        completeness: PARTIAL,
        tenantId: TENANT,
        organizationId: ORG,
      },
    ],
    [
      VALUE_B,
      {
        studentId: STUDENT,
        completeness: PARTIAL,
        tenantId: TENANT,
        organizationId: ORG,
      },
    ],
    [
      VALUE_EMPTY,
      {
        studentId: STUDENT,
        completeness: NO_DATA,
        tenantId: TENANT,
        organizationId: ORG,
      },
    ],
  ]);
  inserts = 0;

  async insertCue(scope: CueScope, row: SupportCueRow) {
    this.inserts += 1;
    void scope;
    if (row.intentId && this.cues.some((c) => c.intentId === row.intentId)) {
      throw new Error('INTENT_ALREADY_RECORDED');
    }
    this.cues.push(row);
  }
  async findCue(scope: CueScope, cueId: string) {
    void scope;
    return this.cues.find((c) => c.id === cueId) ?? null;
  }
  async isReviewerForLeaf(scope: CueScope, actorId: string) {
    void scope;
    return actorId === REVIEWER;
  }
  async findReviewQueue() {
    return [];
  }
  async countOpen() {
    return 0;
  }
  async applyTransition() {
    return false;
  }
  async findByIntent(scope: CueScope, intentId: string) {
    this.reads.push('findByIntent');
    void scope;
    return this.cues.find((c) => c.intentId === intentId) ?? null;
  }
  async findIndicatorValue(scope: CueScope, valueId: string) {
    this.reads.push('findIndicatorValue');
    const row = this.values.get(valueId);
    if (
      !row ||
      row.tenantId !== scope.tenantId ||
      row.organizationId !== scope.organizationId
    )
      return null;
    return { studentId: row.studentId, completeness: row.completeness };
  }
}

describe('FR-005 support-cue generation wiring', () => {
  it('FR-005 creates one SUGGESTED cue from a partial value and records its source value', async () => {
    const store = new ScopedGenerationStore();
    const service = new SupportCueGenerationService(store);
    const result = await service.generateFromIndicatorValue(SCOPE, REVIEWER, {
      valueId: VALUE,
      intentId: INTENT,
    });
    expect(result.state).toBe('SUGGESTED');
    expect(store.cues).toHaveLength(1);
    const [cue] = store.cues;
    expect(cue.id).toBe(result.cueId);
    expect(cue.state).toBe('SUGGESTED');
    expect(cue.studentId).toBe(STUDENT);
    expect(cue.reasonCodes).toEqual(['MISSING_FORUM_POSTS_SOURCE']);
    expect(cue.sources).toEqual(['submissions_on_time']);
    expect(cue.missingSources).toEqual(['forum_posts']);
    expect(cue.sourceValueId).toBe(VALUE);
  });

  it('FR-005 refuses a complete value and writes nothing', async () => {
    const store = new ScopedGenerationStore();
    store.values.set(VALUE, {
      studentId: STUDENT,
      completeness: COMPLETE,
      tenantId: TENANT,
      organizationId: ORG,
    });
    const service = new SupportCueGenerationService(store);
    await expect(
      service.generateFromIndicatorValue(SCOPE, REVIEWER, {
        valueId: VALUE,
        intentId: INTENT,
      }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(store.inserts).toBe(0);
  });

  it('FR-005 refuses a no-data value: no activity is never a cue', async () => {
    const store = new ScopedGenerationStore();
    const service = new SupportCueGenerationService(store);
    await expect(
      service.generateFromIndicatorValue(SCOPE, REVIEWER, {
        valueId: VALUE_EMPTY,
        intentId: INTENT,
      }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(store.inserts).toBe(0);
  });

  it('FR-005 replays the same intent for the same value without a second insert', async () => {
    const store = new ScopedGenerationStore();
    const service = new SupportCueGenerationService(store);
    const first = await service.generateFromIndicatorValue(SCOPE, REVIEWER, {
      valueId: VALUE,
      intentId: INTENT,
    });
    const replay = await service.generateFromIndicatorValue(SCOPE, REVIEWER, {
      valueId: VALUE,
      intentId: INTENT,
    });
    expect(replay.cueId).toBe(first.cueId);
    expect(store.cues).toHaveLength(1);
  });

  it('FR-005 refuses an intent already used for a different value with a conflict', async () => {
    const store = new ScopedGenerationStore();
    const service = new SupportCueGenerationService(store);
    await service.generateFromIndicatorValue(SCOPE, REVIEWER, {
      valueId: VALUE,
      intentId: INTENT,
    });
    await expect(
      service.generateFromIndicatorValue(SCOPE, REVIEWER, {
        valueId: VALUE_B,
        intentId: INTENT,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(store.cues).toHaveLength(1);
  });

  it('FR-005 hides the value from a caller who is not a reviewer of the school', async () => {
    const store = new ScopedGenerationStore();
    const service = new SupportCueGenerationService(store);
    await expect(
      service.generateFromIndicatorValue(SCOPE, OUTSIDER, {
        valueId: VALUE,
        intentId: INTENT,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(store.inserts).toBe(0);
    expect(store.reads).toEqual([]);
  });

  it('FR-005 does not find a value that belongs to another school', async () => {
    const store = new ScopedGenerationStore();
    const service = new SupportCueGenerationService(store);
    const otherScope: CueScope = {
      tenantId: TENANT,
      organizationId: OTHER_ORG,
    };
    await expect(
      service.generateFromIndicatorValue(otherScope, REVIEWER, {
        valueId: VALUE,
        intentId: INTENT,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(store.inserts).toBe(0);
  });

  it('FR-005 route: the controller reads the value tenant-scoped, checks the school and then generates', async () => {
    const store = new ScopedGenerationStore();
    const generation = new SupportCueGenerationService(store);
    const findFirst = jest.fn(async () => ({ organization_id: ORG }));
    const prisma = Object.assign(Object.create(PrismaService.prototype), {
      participation_indicator_values: { findFirst },
    });
    const controller = new SupportCuesController(generation, prisma);
    const req: CapabilityScopedRequest = Object.assign(Object.create(null), {
      user: { sub: REVIEWER, tenant_id: TENANT },
      capabilityGrants: {
        'analytics.support_cue.generate': {
          tenantWide: false,
          organizationIds: [ORG],
        },
      },
    });
    const result = await controller.generateFromValue(
      VALUE,
      { intent_id: INTENT },
      req,
    );
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: VALUE, tenant_id: TENANT },
      select: { organization_id: true },
    });
    expect(result.state).toBe('SUGGESTED');
    expect(store.cues).toHaveLength(1);
  });

  it('FR-005 route: a caller with no authority in the value school is forbidden before any write', async () => {
    const store = new ScopedGenerationStore();
    const generation = new SupportCueGenerationService(store);
    const prisma = Object.assign(Object.create(PrismaService.prototype), {
      participation_indicator_values: {
        findFirst: async () => ({ organization_id: OTHER_ORG }),
      },
    });
    const controller = new SupportCuesController(generation, prisma);
    const req: CapabilityScopedRequest = Object.assign(Object.create(null), {
      user: { sub: REVIEWER, tenant_id: TENANT },
      capabilityGrants: {
        'analytics.support_cue.generate': {
          tenantWide: false,
          organizationIds: [ORG],
        },
      },
    });
    await expect(
      controller.generateFromValue(VALUE, { intent_id: INTENT }, req),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(store.inserts).toBe(0);
  });

  it('FR-005 store: the Prisma value read predicates tenant and school', async () => {
    const findFirst = jest.fn(async () => null);
    const prisma = Object.assign(Object.create(PrismaService.prototype), {
      participation_indicator_values: { findFirst },
    });
    const store = new SupportCuesPrismaStore(prisma);
    await store.findIndicatorValue(SCOPE, VALUE);
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: VALUE, tenant_id: TENANT, organization_id: ORG },
      }),
    );
  });
});
