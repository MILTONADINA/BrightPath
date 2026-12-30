import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import type { SupportCueRow } from './support-cue-store.helper';
import { SupportCueGenerationService } from './support-cue-generation.service';
import { SupportCuesController } from './support-cues.controller';

/** INV-CONTRACT-023: cue generation publishes what the service returns. */
const SCOPE = {
  tenantId: '10000000-0000-4000-8000-000000000001',
  organizationId: '70000000-0000-4000-8000-000000000001',
};
const REVIEWER = '40000000-0000-4000-8000-000000000001';
const VALUE = '50000000-0000-4000-8000-000000000001';

describe('INV-CONTRACT-023 support cue generation response matches its published DTO', () => {
  it('generates a SUGGESTED cue from a partial value and replays it', async () => {
    const cues: SupportCueRow[] = [];
    const store = {
      isReviewerForLeaf: jest.fn(async () => true),
      findIndicatorValue: jest.fn(async () => ({
        studentId: '60000000-0000-4000-8000-000000000001',
        completeness: {
          present: ['submissions_on_time'],
          missing: ['forum_posts'],
          stale: [],
        },
      })),
      findByIntent: jest.fn(
        async (_scope: unknown, intentId: string) =>
          cues.find((c) => c.intentId === intentId) ?? null,
      ),
      insertCue: jest.fn(async (_scope: unknown, row: SupportCueRow) => {
        cues.push(row);
      }),
      findCue: jest.fn(),
      findReviewQueue: jest.fn(),
      countOpen: jest.fn(),
      applyTransition: jest.fn(),
    };
    const service = new SupportCueGenerationService(store);
    const input = {
      valueId: VALUE,
      intentId: '80000000-0000-4000-8000-000000000001',
    };
    const generated = await service.generateFromIndicatorValue(
      SCOPE,
      REVIEWER,
      input,
    );
    const replayed = await service.generateFromIndicatorValue(
      SCOPE,
      REVIEWER,
      input,
    );
    expect(replayed.cueId).toBe(generated.cueId);
    expect(store.insertCue).toHaveBeenCalledTimes(1);
    const mismatches = [generated, replayed].flatMap((body) =>
      routeResponseMismatches(SupportCuesController, 'generateFromValue', body),
    );
    expect(mismatches).toEqual([]);
  });
});
