import { ErrorCode } from '../../common/errors/error-codes';
import { ACTOR, TENANT, type Row } from './comm-outbox-fake.spec-helper';
import {
  referenceFixture,
  CONVERSATION_REF,
  REQUEST,
} from './comm-dispatch-reference.spec-helper';

/**
 * features/feature-09 FR-023 "effect-time gate meaning": the restriction gate
 * covers both FR-010 scopes and the budget gate covers the period allowance.
 * Each case goes through the real acceptance service and the real worker over
 * the in-memory fixture; no live provider or database is claimed here.
 */
type Fixture = Awaited<ReturnType<typeof referenceFixture>>;

const ROWS = 'BP-BLUEPRINT-0301-R02-AC-001 BP-BLUEPRINT-0478-R04-AC-001 FR-023';
const OTHER = '00000000-0000-4000-8000-000000000099';

const sandbox = () => ({
  provider: 'sandbox',
  send: jest.fn(async () => ({
    accepted: true,
    providerReference: 'sandbox-ref',
  })),
});

async function drain(f: Fixture) {
  const provider = sandbox();
  await (await f.worker(provider)).drain();
  return provider.send;
}

async function accepted(): Promise<Fixture> {
  const f = await referenceFixture();
  await f.service.accept(TENANT, ACTOR, REQUEST);
  return f;
}

/** A conversation_send restriction in force on the sender, as FR-010 stores it. */
function restrictSender(f: Fixture, over: Row = {}): void {
  f.restrictions.push({
    tenant_id: TENANT,
    scope: 'conversation_send',
    subject_id: ACTOR,
    conversation_id: CONVERSATION_REF,
    message_id: 'reported-message',
    report_id: 'report',
    step_id: 'step',
    starts_at: new Date(0),
    expires_at: new Date('2999-01-01'),
    ...over,
  });
  f.steps.push({
    tenant_id: TENANT,
    report_id: 'report',
    id: 'step',
    seq: 1,
    kind: 'RESTRICTION',
  });
}

/** Budget versions are append-only: a change is always a newer version. */
function supersede(f: Fixture, over: Row): void {
  f.budgets[0] = { ...f.budgets[0], version: 2, ...over };
}

const outcomes = (f: Fixture) =>
  f.outbox.map((row) => [row.state, row.suppression_reason ?? null]).sort();

describe('dispatch effect-time restriction gate', () => {
  it(`${ROWS} suppresses a queued dispatch once its sender is restricted from sending in the conversation`, async () => {
    const f = await accepted();
    restrictSender(f);

    const send = await drain(f);

    expect(send).not.toHaveBeenCalled();
    expect(outcomes(f)).toEqual([
      ['suppressed', 'MODERATION_RESTRICTED'],
      ['suppressed', 'MODERATION_RESTRICTED'],
    ]);
    expect(f.operations.map((op) => op.state)).toEqual([
      'suppressed',
      'suppressed',
    ]);
  });

  it(`${ROWS} refuses to accept a dispatch from a restricted sender and writes nothing`, async () => {
    const f = await referenceFixture();
    restrictSender(f);

    await expect(
      f.service.accept(TENANT, ACTOR, REQUEST),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });

    expect([
      f.messages.length,
      f.operations.length,
      f.outbox.length,
      f.audit.length,
    ]).toEqual([0, 0, 0, 0]);
  });

  it(`${ROWS} applies only to the restricted sender and conversation in this tenant, and ends with a restoration`, async () => {
    for (const over of [
      { subject_id: OTHER },
      { conversation_id: OTHER },
      { tenant_id: OTHER },
      { expires_at: new Date(1) },
    ]) {
      const unrelated = await accepted();
      restrictSender(unrelated, over);
      expect(await drain(unrelated)).toHaveBeenCalledTimes(2);
    }

    const restored = await accepted();
    restrictSender(restored);
    restored.steps.push({
      tenant_id: TENANT,
      report_id: 'report',
      id: 'restoration',
      seq: 2,
      kind: 'RESTORATION',
    });
    expect(await drain(restored)).toHaveBeenCalledTimes(2);

    const restricted = await accepted();
    restrictSender(restricted);
    expect(await drain(restricted)).not.toHaveBeenCalled();
  });
});

describe('dispatch effect-time budget gate', () => {
  it(`${ROWS} sends nothing when a new version cuts the period allowance to zero after acceptance`, async () => {
    const f = await accepted();
    supersede(f, { period_segment_allowance: 0 });

    const send = await drain(f);

    expect(send).not.toHaveBeenCalled();
    expect(outcomes(f)).toEqual([
      ['suppressed', 'BUDGET_NOT_CURRENT'],
      ['suppressed', 'BUDGET_NOT_CURRENT'],
    ]);
  });

  it(`${ROWS} recounts the allowance only for a newer version, releasing rows until the rest fit`, async () => {
    // Under the reserving version the locked reservation already proved the fit. A
    // concurrent worker's acceptance, recorded before its row leaves 'dispatching',
    // must not be counted a second time against a fully used budget.
    const full = await referenceFixture();
    full.budgets[0].period_segment_allowance = 2;
    await full.service.accept(TENANT, ACTOR, REQUEST);
    full.acceptances.push({ segments: 1 });
    expect(await drain(full)).toHaveBeenCalledTimes(2);

    const lowered = await accepted();
    supersede(lowered, { period_segment_allowance: 1 });
    expect(await drain(lowered)).toHaveBeenCalledTimes(1);
    expect(outcomes(lowered)).toEqual([
      ['accepted', null],
      ['suppressed', 'BUDGET_NOT_CURRENT'],
    ]);
  });

  it(`${ROWS} counts the row being sent when a newer budget period began after it was queued`, async () => {
    const f = await accepted();
    for (const row of f.outbox) row.created_at = new Date('2001-01-01');
    supersede(f, {
      period_start: new Date('2002-01-01'),
      period_segment_allowance: 1,
    });

    const send = await drain(f);

    expect(send).toHaveBeenCalledTimes(1);
    expect(outcomes(f)).toEqual([
      ['accepted', null],
      ['suppressed', 'BUDGET_NOT_CURRENT'],
    ]);
  });
});
