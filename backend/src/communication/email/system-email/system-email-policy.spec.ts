import { boundaryFixture } from './system-email-boundary.spec-helper';
import { SystemEmailIssuanceStore } from './system-email-issuance.store';
import type { SystemEmailTransaction } from './system-email-issuance.types';
import type { SystemEmailResolution } from './system-email-boundary.types';

describe('System email closed registry and runtime policy', () => {
  it('rejects duplicate resolver registration', () => {
    const f = boundaryFixture();
    expect(() =>
      f.registry.register(f.context.purpose, { resolve: f.resolve }),
    ).toThrow('SYSTEM_EMAIL_INVALID_RESOLVER');
  });

  it.each([
    { enabled: false },
    { maxPayloadBytes: 0 },
    { maxPayloadBytes: -1 },
    { maxPayloadBytes: 1.5 },
    { fingerprintKey: Buffer.alloc(0) },
    { namespace: '' },
    { providerAccount: '' },
    { sender: 'a@example.test,b@example.test' },
    { approvedOrigins: [] },
    { templateVersions: [] },
  ])(
    'absent/invalid approved configuration %j refuses initiation',
    async (change) => {
      const f = boundaryFixture();
      f.configure(change);
      await expect(f.boundary.send(f.context)).resolves.toMatchObject({
        success: false,
      });
      expect(f.reserve).not.toHaveBeenCalled();
      expect(f.initiate).not.toHaveBeenCalled();
    },
  );

  it('rejects a runtime single-element recipient array rather than coercing it', async () => {
    const f = boundaryFixture();
    const malformed: SystemEmailResolution = JSON.parse(
      JSON.stringify({
        ...f.resolution(),
        recipient: ['identity@example.test'],
      }),
    );
    f.change({ recipient: malformed.recipient });
    await expect(f.boundary.send(f.context)).resolves.toMatchObject({
      success: false,
    });
    expect(f.initiate).not.toHaveBeenCalled();
  });

  it.each([
    'revoked',
    'consumed',
    'identity disabled',
    'inviter revoked',
    'headroom unavailable',
    'factor denied',
    'foreign tenant/school',
  ])('resolver refusal for %s makes zero provider calls', async () => {
    const f = boundaryFixture();
    f.change({ admitted: false });
    await expect(f.boundary.send(f.context)).resolves.toMatchObject({
      success: false,
    });
    expect(f.initiate).not.toHaveBeenCalled();
  });

  it('kill switch denies new initiation while existing store outcome recording remains available', async () => {
    const f = boundaryFixture();
    await f.boundary.send(f.context);
    f.configure({ enabled: false });
    await expect(f.boundary.send(f.context)).resolves.toMatchObject({
      success: false,
    });
    expect(f.initiate).toHaveBeenCalledTimes(1);
    let row = f.current()!;
    const audit = jest.fn().mockResolvedValue({});
    const tx = {
      system_email_effects: {
        findFirst: jest
          .fn()
          .mockImplementation(() => Promise.resolve({ ...row })),
        updateMany: jest.fn().mockImplementation(({ data }) => {
          row = { ...row, ...data };
          return Promise.resolve({ count: 1 });
        }),
      },
      system_email_audit: { create: audit },
    } as SystemEmailTransaction;
    const store = new SystemEmailIssuanceStore({
      $transaction: (work) => work(tx),
    });
    await store.recordOutcome(row.id, 'CONFIRMED');
    expect(row.state).toBe('CONFIRMED');
    expect(audit).toHaveBeenCalledWith({
      data: expect.objectContaining({ event: 'OUTCOME', state: 'CONFIRMED' }),
    });
    expect(f.initiate).toHaveBeenCalledTimes(1);
  });
});
