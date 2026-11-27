import { AuditIntegrityCronController } from './audit-integrity-cron.controller';
import { runAuditIntegrityPass } from './audit-integrity-pass.helper';

jest.mock('./audit-integrity-pass.helper', () => ({
  runAuditIntegrityPass: jest.fn(),
}));

describe('AuditIntegrityCronController', () => {
  it('runs one integrity pass with the injected collaborators and returns its summary', async () => {
    const summary = { chains: 2 };
    (runAuditIntegrityPass as jest.Mock).mockResolvedValue(summary);
    const prisma = {} as never;
    const signer = { keyRef: null } as never;
    const mirror = {} as never;
    const verify = {} as never;
    const alerts = {} as never;
    const controller = new AuditIntegrityCronController(
      prisma,
      signer,
      mirror,
      verify,
      alerts,
    );

    await expect(controller.run()).resolves.toBe(summary);

    const deps = (runAuditIntegrityPass as jest.Mock).mock.calls[0][0];
    expect(deps).toMatchObject({ prisma, signer, mirror, verify, alerts });
    expect(deps.logger).toBeDefined();
  });

  it('propagates a failed pass instead of swallowing it', async () => {
    (runAuditIntegrityPass as jest.Mock).mockRejectedValue(
      new Error('lease lost'),
    );
    const controller = new AuditIntegrityCronController(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    await expect(controller.run()).rejects.toThrow('lease lost');
  });
});
