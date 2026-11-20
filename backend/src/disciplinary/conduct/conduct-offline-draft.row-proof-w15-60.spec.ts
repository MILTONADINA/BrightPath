import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CONDUCT_OFFLINE_DRAFT_MAX_ITEMS,
  ConductOfflineDraftValidateDto,
} from '../dto/conduct-offline-draft.dto';
import {
  CONDUCT_DRAFT_CLOCK_SKEW_MS,
  ConductOfflineDraftService,
} from './conduct-offline-draft.service';

/**
 * Feature 60 FR-018 row proof (W15).
 *
 * The server half of FR-018 is a typed, bounded validation of offline conduct
 * draft intents: a draft is an allegation intent only, it never carries an
 * outcome, tenant or school, nothing is stored or submitted, and the answer is
 * truthful about unsynced state (`submitted` is always false). The behaviour
 * this row also requires — an encrypted principal/tenant/school device
 * partition, the emergency-routing prompt and the purge after logout, user
 * switch, revocation, custody change or device loss — is native-client
 * behaviour (apps/flutter) and has no backend contract, so it stays unproven
 * here and every draft stays deny-by-default: no server path may read or
 * write a draft.
 */
const NOW = new Date('2026-11-12T08:00:00Z');
const INTENT_A = '00000000-0000-4000-8000-0000000000a1';
const INTENT_B = '00000000-0000-4000-8000-0000000000a2';
const NARRATIVE = 'Two learners argued at the gate';

function draft(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: INTENT_A,
    narrative: NARRATIVE,
    occurredAt: '2026-11-12T07:00:00Z',
    reportedAt: '2026-11-12T07:30:00Z',
    ...overrides,
  };
}

async function shapeErrors(body: unknown) {
  const dto = plainToInstance(ConductOfflineDraftValidateDto, body);
  return validate(dto, { whitelist: true, forbidNonWhitelisted: true });
}

describe('feature 60 conduct offline draft row proof (W15)', () => {
  it('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (the encrypted device partition, emergency-routing prompt and post-logout/device-loss purge are native-client behaviour with no backend contract): the server validates bounded typed draft intents, stores and submits nothing and refuses outcome or authority fields', async () => {
    const service = new ConductOfflineDraftService();

    // No constructor dependency: the route cannot read or write a record, so a
    // draft can never be stored, submitted or leaked by the backend.
    expect(ConductOfflineDraftService.length).toBe(0);

    // The whitelist DTO refuses an outcome, an authority field or any other
    // unlisted key before the service runs.
    for (const field of ['status', 'finding', 'sanction', 'tenant_id']) {
      const errors = await shapeErrors({
        items: [draft({ [field]: 'resolved' })],
      });
      expect(errors.length).toBeGreaterThan(0);
    }
    expect((await shapeErrors({ items: [draft()] })).length).toBe(0);

    // Bounded durable intent: the batch has an explicit floor and ceiling.
    const tooMany = Array.from(
      { length: CONDUCT_OFFLINE_DRAFT_MAX_ITEMS + 1 },
      (_, i) => draft({ intent_id: `${INTENT_A.slice(0, -2)}${i}` }),
    );
    expect((await shapeErrors({ items: tooMany })).length).toBeGreaterThan(0);
    expect((await shapeErrors({ items: [] })).length).toBeGreaterThan(0);

    // Truthful submission state: even a fully valid draft is not submitted,
    // so validation never promises that background sync will protect anyone.
    const body = plainToInstance(ConductOfflineDraftValidateDto, {
      items: [draft({ studentRef: INTENT_B })],
    });
    const snapshot = JSON.stringify(body);
    const expected = service.validate(body, NOW);
    expect(expected).toEqual({
      results: [{ intent_id: INTENT_A, valid: true, issues: [] }],
      submitted: false,
    });
    expect(JSON.stringify(body)).toBe(snapshot);
    expect(JSON.stringify(expected)).not.toContain(NARRATIVE);
    expect(JSON.stringify(expected)).not.toContain(INTENT_B);

    // Cross-field issues stay typed and per-item: a duplicated intent, a blank
    // narrative, an event after its report and a report beyond clock skew.
    const future = new Date(
      NOW.getTime() + CONDUCT_DRAFT_CLOCK_SKEW_MS + 60_000,
    ).toISOString();
    const result = service.validate(
      plainToInstance(ConductOfflineDraftValidateDto, {
        items: [
          draft(),
          draft({
            intent_id: INTENT_B,
            narrative: '   ',
            occurredAt: '2026-11-12T07:45:00Z',
            reportedAt: '2026-11-12T07:30:00Z',
          }),
          draft({ reportedAt: future }),
        ],
      }),
      NOW,
    );
    expect(result.submitted).toBe(false);
    expect(result.results).toEqual([
      {
        intent_id: INTENT_A,
        valid: false,
        issues: ['DUPLICATE_INTENT_IN_BATCH'],
      },
      {
        intent_id: INTENT_B,
        valid: false,
        issues: ['NARRATIVE_BLANK', 'OCCURRED_AFTER_REPORTED'],
      },
      {
        intent_id: INTENT_A,
        valid: false,
        issues: ['REPORTED_IN_FUTURE', 'DUPLICATE_INTENT_IN_BATCH'],
      },
    ]);
  });
});
