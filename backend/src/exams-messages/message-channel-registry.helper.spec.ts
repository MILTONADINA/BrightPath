import { ForbiddenException } from '@nestjs/common';
import { listConfiguredMessageChannels } from './message-channel-registry.helper';

function prisma(rows: {
  profile?: { tenant_id: string | null } | null;
  sms?: unknown;
  wa?: unknown;
  email?: unknown;
}) {
  return {
    profiles: { findUnique: jest.fn().mockResolvedValue(rows.profile ?? null) },
    sms_settings: { findFirst: jest.fn().mockResolvedValue(rows.sms ?? null) },
    whatsapp_settings: {
      findFirst: jest.fn().mockResolvedValue(rows.wa ?? null),
    },
    integration_settings: {
      findFirst: jest.fn().mockResolvedValue(rows.email ?? null),
    },
  };
}

describe('listConfiguredMessageChannels', () => {
  it('refuses a caller with no tenant and reads no integration store', async () => {
    const p = prisma({ profile: { tenant_id: null } });
    await expect(
      listConfiguredMessageChannels(p as never, 'u1'),
    ).rejects.toThrow(ForbiddenException);
    expect(p.sms_settings.findFirst).not.toHaveBeenCalled();
    const none = prisma({ profile: null });
    await expect(
      listConfiguredMessageChannels(none as never, 'u1'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('scopes every store read to the caller tenant and returns an empty registry when nothing is configured', async () => {
    const p = prisma({ profile: { tenant_id: 't1' } });
    await expect(
      listConfiguredMessageChannels(p as never, 'u1'),
    ).resolves.toEqual([]);
    expect(p.sms_settings.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
    });
    expect(p.whatsapp_settings.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
    });
    expect(p.integration_settings.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      integration_type: 'email',
    });
  });

  it('lists configured channels and exposes only id/type/provider/active (no secrets)', async () => {
    const p = prisma({
      profile: { tenant_id: 't1' },
      sms: {
        id: 's',
        provider: 'africastalking',
        is_active: true,
        api_key: 'SECRET',
      },
      wa: { id: 'w', provider: 'twilio', is_active: true },
      email: { id: 'e', provider: 'smtp', is_active: false },
    });
    const out = await listConfiguredMessageChannels(p as never, 'u1');
    expect(out).toEqual([
      {
        id: 's',
        channel_type: 'sms',
        provider: 'africastalking',
        is_active: true,
      },
      {
        id: 'w',
        channel_type: 'whatsapp',
        provider: 'twilio',
        is_active: true,
      },
      { id: 'e', channel_type: 'email', provider: 'smtp', is_active: false },
    ]);
    expect(JSON.stringify(out)).not.toContain('SECRET');
  });

  it('defaults null is_active to inactive and a null WhatsApp provider to meta', async () => {
    const p = prisma({
      profile: { tenant_id: 't1' },
      sms: { id: 's', provider: 'x', is_active: null },
      wa: { id: 'w', provider: null, is_active: null },
      email: { id: 'e', provider: 'smtp', is_active: null },
    });
    const out = await listConfiguredMessageChannels(p as never, 'u1');
    expect(out.map((c) => c.is_active)).toEqual([false, false, false]);
    expect(out[1].provider).toBe('meta');
  });
});
