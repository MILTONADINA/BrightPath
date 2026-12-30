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
 * FR-018 (BP-BLUEPRINT-0747-001), server half: typed offline draft intents are
 * validated per item; status, finding, sanction and tenant fields are refused
 * by the whitelist DTO; nothing is stored or submitted.
 */
const NOW = new Date('2026-11-12T08:00:00Z');
const INTENT_A = '00000000-0000-4000-8000-0000000000a1';
const INTENT_B = '00000000-0000-4000-8000-0000000000a2';

function draft(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: INTENT_A,
    narrative: 'Two learners argued at the gate',
    occurredAt: '2026-11-12T07:00:00Z',
    reportedAt: '2026-11-12T07:30:00Z',
    ...overrides,
  };
}

async function shapeErrors(body: unknown) {
  const dto = plainToInstance(ConductOfflineDraftValidateDto, body);
  return validate(dto, { whitelist: true, forbidNonWhitelisted: true });
}

describe('FR-018 offline draft validation (server contract)', () => {
  const service = new ConductOfflineDraftService();

  it('accepts a well-formed typed draft intent', async () => {
    expect(
      await shapeErrors({
        items: [draft({ studentRef: INTENT_B, reporterContact: 'staff room' })],
      }),
    ).toEqual([]);
  });

  it.each([
    ['status', 'resolved'],
    ['finding', 'substantiated'],
    ['sanction', 'suspension'],
    ['tenant_id', INTENT_B],
    ['organization_id', INTENT_B],
  ])('refuses a draft carrying %s', async (field, value) => {
    const errors = await shapeErrors({ items: [draft({ [field]: value })] });
    expect(errors.length).toBeGreaterThan(0);
  });

  it('bounds the batch and refuses an empty one', async () => {
    const many = Array.from(
      { length: CONDUCT_OFFLINE_DRAFT_MAX_ITEMS + 1 },
      () => draft(),
    );
    expect((await shapeErrors({ items: many })).length).toBeGreaterThan(0);
    expect((await shapeErrors({ items: [] })).length).toBeGreaterThan(0);
  });

  it('refuses a non-uuid intent and a malformed instant', async () => {
    expect(
      (await shapeErrors({ items: [draft({ intent_id: 'abc' })] })).length,
    ).toBeGreaterThan(0);
    expect(
      (await shapeErrors({ items: [draft({ occurredAt: 'yesterday' })] }))
        .length,
    ).toBeGreaterThan(0);
  });

  it('answers one result per item with cross-field issues', () => {
    const result = service.validate(
      {
        items: [
          draft(),
          draft({
            intent_id: INTENT_B,
            narrative: '   ',
            occurredAt: '2026-11-12T07:45:00Z',
            reportedAt: '2026-11-12T07:30:00Z',
          }),
        ],
      } as ConductOfflineDraftValidateDto,
      NOW,
    );
    expect(result.submitted).toBe(false);
    expect(result.results).toEqual([
      { intent_id: INTENT_A, valid: true, issues: [] },
      {
        intent_id: INTENT_B,
        valid: false,
        issues: ['NARRATIVE_BLANK', 'OCCURRED_AFTER_REPORTED'],
      },
    ]);
  });

  it('flags a report instant beyond clock skew and a duplicated intent', () => {
    const future = new Date(
      NOW.getTime() + CONDUCT_DRAFT_CLOCK_SKEW_MS + 60_000,
    ).toISOString();
    const result = service.validate(
      {
        items: [draft({ reportedAt: future }), draft()],
      } as ConductOfflineDraftValidateDto,
      NOW,
    );
    expect(result.results[0].issues).toEqual(
      expect.arrayContaining([
        'REPORTED_IN_FUTURE',
        'DUPLICATE_INTENT_IN_BATCH',
      ]),
    );
    expect(result.results[1].issues).toEqual(['DUPLICATE_INTENT_IN_BATCH']);
  });

  it('a small clock skew is not a future report', () => {
    const skewed = new Date(NOW.getTime() + 60_000).toISOString();
    const result = service.validate(
      {
        items: [draft({ reportedAt: skewed })],
      } as ConductOfflineDraftValidateDto,
      NOW,
    );
    expect(result.results[0].valid).toBe(true);
  });
});
