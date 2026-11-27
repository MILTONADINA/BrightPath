import { Prisma } from '@prisma/client';
import { OpsSignalsService } from './ops-signals.service';
import { requestDigest } from './cohort-profiles-schema';
import { validateSignalInventory } from './ops-signal-inventory.helper';

jest.mock('./ops-signal-inventory.helper', () => ({
  validateSignalInventory: jest.fn(),
}));
jest.mock('./control-plane-audit.helper', () => ({
  writeControlAudit: jest.fn().mockResolvedValue(undefined),
}));

const dto = {
  inventory_type: 'BACKEND',
  journey: 'login',
  signal_name: 'login_latency',
  unit: 'ms',
  outcome_values: ['ok'],
  fields: [{ name: 'route', transform: 'NONE' }],
  labels: [{ name: 'outcome', allowed_values: ['ok'] }],
  retention_class: 'OPERATIONAL',
  retention_days: 30,
  alert_owner: 'sre',
  runbook_ref: 'rb',
  missing_signal_after_seconds: 600,
  intent_id: 'i1',
} as never;
const digest = requestDigest('ops.signal_inventory.approve', {
  ...(dto as object),
});
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

function setup() {
  const tx = { signal_inventories: { create: jest.fn() } };
  const prisma = {
    signal_inventories: { findUnique: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { tx, prisma, svc: new OpsSignalsService(prisma as never) };
}

beforeEach(() => {
  jest.clearAllMocks();
  (validateSignalInventory as jest.Mock).mockReturnValue(null);
});

describe('OpsSignalsService.approveInventory', () => {
  it('replays an identical approval and refuses a different request under the intent', async () => {
    const { prisma, svc } = setup();
    prisma.signal_inventories.findUnique.mockResolvedValue({
      id: 'inv1',
      request_digest: digest,
    });
    await expect(svc.approveInventory('actor', dto)).resolves.toMatchObject({
      id: 'inv1',
    });
    expect(validateSignalInventory).not.toHaveBeenCalled();
    prisma.signal_inventories.findUnique.mockResolvedValue({
      id: 'inv1',
      request_digest: 'other',
    });
    await expect(svc.approveInventory('actor', dto)).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
  });

  it('maps an unapproved field to its code and an unbounded cardinality to another, naming the signal', async () => {
    const { prisma, svc } = setup();
    (validateSignalInventory as jest.Mock).mockReturnValue({
      code: 'FIELD_UNAPPROVED',
      name: 'email',
    });
    await expect(svc.approveInventory('actor', dto)).rejects.toMatchObject({
      code: expect.stringContaining('UNAPPROVED'),
      details: { name: 'email' },
    });
    (validateSignalInventory as jest.Mock).mockReturnValue({
      code: 'CARDINALITY_UNBOUNDED',
      name: 'user_id',
    });
    await expect(svc.approveInventory('actor', dto)).rejects.toMatchObject({
      code: expect.stringContaining('CARDINALITY'),
      details: { name: 'user_id' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('approves with copied field and label lists and an audit row', async () => {
    const { tx, svc } = setup();
    tx.signal_inventories.create.mockResolvedValue({ id: 'inv9' });
    await expect(svc.approveInventory('actor', dto)).resolves.toEqual({
      id: 'inv9',
    });
    const data = tx.signal_inventories.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      status: 'APPROVED',
      intent_id: 'i1',
      request_digest: digest,
      approved_by: 'actor',
      signal_name: 'login_latency',
      fields: [{ name: 'route', transform: 'NONE' }],
    });
    expect(data.fields[0]).not.toBe((dto as any).fields[0]);
    const { writeControlAudit } = jest.requireMock(
      './control-plane-audit.helper',
    );
    expect(writeControlAudit.mock.calls[0][1]).toMatchObject({
      action: 'ops.signal_inventory.approved',
      resource_id: 'inv9',
      actor_id: 'actor',
      details: { inventory_type: 'BACKEND' },
    });
  });

  it('on a unique race returns the same-request winner, refuses another, and reports an existing inventory otherwise', async () => {
    const { tx, prisma, svc } = setup();
    tx.signal_inventories.create.mockRejectedValue(unique());
    prisma.signal_inventories.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'win', request_digest: digest });
    await expect(svc.approveInventory('actor', dto)).resolves.toMatchObject({
      id: 'win',
    });
    prisma.signal_inventories.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'win', request_digest: 'other' });
    await expect(svc.approveInventory('actor', dto)).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
    prisma.signal_inventories.findUnique.mockResolvedValue(null);
    await expect(svc.approveInventory('actor', dto)).rejects.toMatchObject({
      code: expect.stringContaining('INVENTORY'),
    });
    const boom = new Error('boom');
    tx.signal_inventories.create.mockRejectedValue(boom);
    await expect(svc.approveInventory('actor', dto)).rejects.toBe(boom);
  });
});
