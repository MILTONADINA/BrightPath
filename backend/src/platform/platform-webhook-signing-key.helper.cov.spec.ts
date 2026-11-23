import { currentWebhookSigningSecret } from './platform-webhook-signing-key.helper';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const ORG_A = '22222222-2222-4222-8222-222222222222';
const SUB_A = '44444444-4444-4444-8444-444444444444';
const URL_A = 'https://hooks.example.org/brightpath-a';
const KEY_SECRET = 'whsec-test-' + 'current-key';

function reader() {
  return {
    webhook_subscriptions: { findFirst: jest.fn(async () => null) },
    webhook_signing_keys: { findFirst: jest.fn(async () => null) },
  };
}

describe('currentWebhookSigningSecret', () => {
  it('never reads a key for the tenant-less platform probe', async () => {
    const prisma = reader();
    const decrypt = jest.fn((value: string) => value);

    expect(
      await currentWebhookSigningSecret(
        prisma as never,
        { decrypt },
        null,
        URL_A,
      ),
    ).toBeNull();
    expect(prisma.webhook_subscriptions.findFirst).not.toHaveBeenCalled();
    expect(prisma.webhook_signing_keys.findFirst).not.toHaveBeenCalled();
    expect(decrypt).not.toHaveBeenCalled();
  });

  it('returns null when the tenant has no subscription at that URL', async () => {
    const prisma = reader();
    const decrypt = jest.fn((value: string) => value);

    expect(
      await currentWebhookSigningSecret(
        prisma as never,
        { decrypt },
        TENANT_A,
        URL_A,
      ),
    ).toBeNull();
    expect(prisma.webhook_subscriptions.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: TENANT_A, url: URL_A },
      select: { id: true, organization_id: true },
    });
    expect(prisma.webhook_signing_keys.findFirst).not.toHaveBeenCalled();
  });

  it('returns null when the subscription has no CURRENT key row', async () => {
    const prisma = reader();
    prisma.webhook_subscriptions.findFirst.mockResolvedValue({
      id: SUB_A,
      organization_id: ORG_A,
    });
    const decrypt = jest.fn((value: string) => value);

    expect(
      await currentWebhookSigningSecret(
        prisma as never,
        { decrypt },
        TENANT_A,
        URL_A,
      ),
    ).toBeNull();
    expect(prisma.webhook_signing_keys.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT_A,
        organization_id: ORG_A,
        subscription_id: SUB_A,
        state: 'CURRENT',
      },
      select: { secret_encrypted: true },
    });
    expect(decrypt).not.toHaveBeenCalled();
  });

  it('decrypts the CURRENT key of the subscription at that URL', async () => {
    const prisma = reader();
    prisma.webhook_subscriptions.findFirst.mockResolvedValue({
      id: SUB_A,
      organization_id: ORG_A,
    });
    prisma.webhook_signing_keys.findFirst.mockResolvedValue({
      secret_encrypted: `enc(${KEY_SECRET})`,
    });
    const decrypt = jest.fn((value: string) => value);

    expect(
      await currentWebhookSigningSecret(
        prisma as never,
        { decrypt },
        TENANT_A,
        URL_A,
      ),
    ).toBe(`enc(${KEY_SECRET})`);
    expect(decrypt).toHaveBeenCalledTimes(1);
    expect(decrypt).toHaveBeenCalledWith(`enc(${KEY_SECRET})`);
  });
});
