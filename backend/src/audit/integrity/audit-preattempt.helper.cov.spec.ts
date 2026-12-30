import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors';
import { appendAuditFact } from './audit-fact-writer.helper';
import {
  reconcilePreAttempt,
  runExternalEffectOnce,
  type ExternalEffectRequest,
} from './audit-preattempt.helper';

jest.mock('./audit-fact-writer.helper', () => ({ appendAuditFact: jest.fn() }));

const req: ExternalEffectRequest = {
  tenantId: 'tenant-test-1',
  organizationId: 'org-test-1',
  effectId: 'effect-test-1',
  intentId: 'idem-test-1',
  operation: 'op.sms.send',
  principalType: 'USER' as never,
  principalId: 'user-test-1',
};

function build(
  opts: {
    rows?: Array<unknown>;
    updateCounts?: number[];
    createError?: unknown;
  } = {},
) {
  const rows = [...(opts.rows ?? [])];
  const counts = [...(opts.updateCounts ?? [])];
  const audit_preattempts = {
    findFirst: jest.fn(async () =>
      rows.length > 1 ? rows.shift() : (rows[0] ?? null),
    ),
    create: opts.createError
      ? jest.fn().mockRejectedValue(opts.createError)
      : jest.fn().mockResolvedValue({}),
    updateMany: jest.fn(async () => ({
      count: counts.length ? counts.shift() : 1,
    })),
  };
  const db = {
    audit_preattempts,
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) =>
      fn({ audit_preattempts }),
    ),
  };
  return { db: db as never, audit_preattempts, raw: db };
}

const row = (state: string, over: Record<string, unknown> = {}) => ({
  intent_id: req.intentId,
  operation: req.operation,
  state,
  ...over,
});

beforeEach(() =>
  (appendAuditFact as jest.Mock).mockReset().mockResolvedValue({}),
);

describe('external effect pre-attempt edge paths', () => {
  const never = jest.fn().mockRejectedValue(new Error('probe must not run'));

  it('reconciles through the probe when a concurrent caller committed the same effect identity first', async () => {
    const dup = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const h = build({ rows: [null, row('PENDING')], createError: dup });
    const dispatch = jest.fn();
    const probe = jest
      .fn()
      .mockResolvedValue({ status: 'SUCCEEDED', providerRef: 'prov-1' });
    const out = await runExternalEffectOnce(h.db, req, dispatch, probe);
    expect(out).toEqual({
      effectId: req.effectId,
      state: 'SUCCEEDED',
      initiated: false,
    });
    expect(dispatch).not.toHaveBeenCalled();
    expect(h.audit_preattempts.updateMany.mock.calls[0][0].data).toMatchObject({
      state: 'SUCCEEDED',
      provider_ref: 'prov-1',
    });
  });

  it('rethrows a pre-attempt write failure that is not a unique violation, never dispatching', async () => {
    const h = build({ rows: [null], createError: new Error('db down') });
    const dispatch = jest.fn();
    await expect(
      runExternalEffectOnce(h.db, req, dispatch, never),
    ).rejects.toThrow('db down');
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('reports INDETERMINATE and logs when the dispatch is lost and the indeterminate mark also fails', async () => {
    const error = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const h = build({ rows: [null] });
    h.audit_preattempts.updateMany.mockRejectedValueOnce(new Error('db down'));
    const out = await runExternalEffectOnce(
      h.db,
      req,
      jest.fn().mockRejectedValue(new Error('timeout')),
      never,
    );
    expect(out).toEqual({
      effectId: req.effectId,
      state: 'INDETERMINATE',
      initiated: true,
    });
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('left PENDING for reconciliation'),
    );
    error.mockRestore();
  });

  it('reports INDETERMINATE, not success, when the provider succeeded but the outcome fact did not commit', async () => {
    const h = build({ rows: [null], updateCounts: [0] });
    const out = await runExternalEffectOnce(
      h.db,
      req,
      jest.fn().mockResolvedValue({ kind: 'SUCCEEDED' }),
      never,
    );
    expect(out).toEqual({
      effectId: req.effectId,
      state: 'INDETERMINATE',
      initiated: true,
    });
  });

  it('refuses reconciling an effect identity that has no pre-attempt', async () => {
    const h = build({ rows: [null] });
    await expect(reconcilePreAttempt(h.db, req, never)).rejects.toMatchObject({
      code: ErrorCode.AUDIT_EFFECT_NOT_FOUND,
    });
  });

  it('refuses an effect identity already bound to another intent', async () => {
    const h = build({ rows: [row('PENDING', { intent_id: 'idem-other' })] });
    await expect(reconcilePreAttempt(h.db, req, never)).rejects.toMatchObject({
      code: ErrorCode.AUDIT_EFFECT_IDENTITY_CONFLICT,
    });
  });

  it('returns a terminal state without probing the provider', async () => {
    const h = build({ rows: [row('FAILED')] });
    expect(await reconcilePreAttempt(h.db, req, never)).toEqual({
      effectId: req.effectId,
      state: 'FAILED',
      initiated: false,
    });
    expect(never).not.toHaveBeenCalled();
    expect(h.audit_preattempts.updateMany).not.toHaveBeenCalled();
  });

  it('keeps an unknown provider status INDETERMINATE for the next pass', async () => {
    const h = build({ rows: [row('PENDING')] });
    const out = await reconcilePreAttempt(
      h.db,
      req,
      jest.fn().mockResolvedValue({ status: 'UNKNOWN' }),
    );
    expect(out).toEqual({
      effectId: req.effectId,
      state: 'INDETERMINATE',
      initiated: false,
    });
    expect(h.audit_preattempts.updateMany.mock.calls[0][0].data.state).toBe(
      'INDETERMINATE',
    );
  });

  it('answers the concurrently settled state when this reconciliation loses the guarded update', async () => {
    const h = build({
      rows: [row('INDETERMINATE'), row('SUCCEEDED')],
      updateCounts: [0],
    });
    const out = await reconcilePreAttempt(
      h.db,
      req,
      jest.fn().mockResolvedValue({ status: 'FAILED' }),
    );
    expect(out).toEqual({
      effectId: req.effectId,
      state: 'SUCCEEDED',
      initiated: false,
    });
  });

  it('falls back to INDETERMINATE when the row vanished after losing the guarded update', async () => {
    const h = build({ rows: [row('INDETERMINATE'), null], updateCounts: [0] });
    const out = await reconcilePreAttempt(
      h.db,
      req,
      jest.fn().mockResolvedValue({ status: 'FAILED' }),
    );
    expect(out.state).toBe('INDETERMINATE');
  });
});
