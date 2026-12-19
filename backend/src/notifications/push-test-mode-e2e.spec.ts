/**
 * ADR-012 F17 (push stops at logout or switch) and BP-PUSH-WAKE-001 in TEST
 * MODE: the backend push path end to end with a fake transport. Only
 * firebase-admin (the provider transport) and the Prisma store are faked; the
 * real NotificationPushService and NotificationDeviceTokensService run, so the
 * tenant and principal predicates they apply are the ones under test. No
 * provider account and no network are used.
 */
import { ConfigService } from '@nestjs/config';
import { NotificationPushAdmission } from './notification-push-admission.helper';
import { double } from './push-admission.spec-helper';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationDeviceTokensService } from './notification-device-tokens.service';
import {
  NotificationPushService,
  type Notification,
} from './notification-push.service';

const sendEach = jest.fn();
jest.mock('firebase-admin', () => ({
  apps: [{}],
  messaging: () => ({ sendEachForMulticast: (m: unknown) => sendEach(m) }),
}));

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '22222222-2222-4222-8222-222222222222';
const PRINCIPAL_A = 'user-a';
const PRINCIPAL_B = 'user-b';

type TokenRow = {
  tenant_id: string;
  setting_category: string;
  settings: unknown;
};

/**
 * In-memory stand-in for the two tables the device-token service reads and the
 * UPDATE it issues on unregister. The UPDATE's parameter order is
 * [...tokensToRemove, tenantId, settingCategory]; the fake applies its
 * `tenant_id` and `setting_category` predicates exactly, so a token row of
 * another tenant or principal is never touched.
 */
function fakeStore() {
  const profiles = new Map<string, { tenant_id: string | null }>();
  const rows: TokenRow[] = [];
  const executed: Prisma.Sql[] = [];
  const prisma = Object.assign(Object.create(PrismaService.prototype), {
    profiles: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        profiles.get(where.id) ?? null,
    },
    tenant_settings: {
      findFirst: async ({
        where,
      }: {
        where: { tenant_id: string; setting_category: string };
      }) =>
        rows.find(
          (r) =>
            r.tenant_id === where.tenant_id &&
            r.setting_category === where.setting_category,
        ) ?? null,
    },
    $executeRaw: async (sql: Prisma.Sql) => {
      executed.push(sql);
      const tokensToRemove = sql.values.slice(0, -2) as string[];
      const tenantId = sql.values[sql.values.length - 2] as string;
      const category = sql.values[sql.values.length - 1] as string;
      const row = rows.find(
        (r) => r.tenant_id === tenantId && r.setting_category === category,
      );
      if (!row) return 0;
      const tokens = (row.settings as { tokens: { token: string }[] }).tokens;
      row.settings = {
        tokens: tokens.filter((t) => !tokensToRemove.includes(t.token)),
      };
      return 1;
    },
  }) as PrismaService;
  const signIn = (userId: string, tenantId: string | null) =>
    profiles.set(userId, { tenant_id: tenantId });
  const register = (userId: string, tenantId: string, token: string) =>
    rows.push({
      tenant_id: tenantId,
      setting_category: `device_tokens_${userId}`,
      settings: { tokens: [{ token, platform: 'android' }] },
    });
  return { prisma, signIn, register, executed };
}

function pushFor(store: ReturnType<typeof fakeStore>) {
  const tokens = new NotificationDeviceTokensService(store.prisma);
  const admission = double(NotificationPushAdmission, {
    admit: jest.fn().mockResolvedValue(true),
  });
  const config = new ConfigService({});
  const push = new NotificationPushService(config, tokens, admission);
  push.fcmEnabled = true;
  return { push, tokens };
}

const enabledEvent = (userId: string, tenantId: string): Notification => ({
  id: 'n-7',
  tenantId,
  userId,
  title: 'Grade posted for Ama Mensah',
  message: 'Maths 91%',
  type: 'info',
  category: 'grade',
  channels: ['push'],
  read: false,
  createdAt: new Date('2026-11-30T08:00:00Z'),
});

describe('ADR-012 F17 / BP-PUSH-WAKE-001 push in test mode (fake transport)', () => {
  beforeEach(() => sendEach.mockReset());

  it('ADR-012 F17: an enabled event reaches only the recipient registered token in the recipient tenant', async () => {
    const store = fakeStore();
    store.signIn(PRINCIPAL_A, TENANT_A);
    store.signIn(PRINCIPAL_B, TENANT_A);
    // A stale token recorded for A under another tenant must not be addressed.
    // It is seeded first so a lookup that drops the tenant predicate would
    // pick it up.
    store.register(PRINCIPAL_A, TENANT_B, 'tk-a-other-tenant');
    store.register(PRINCIPAL_A, TENANT_A, 'tk-a');
    store.register(PRINCIPAL_B, TENANT_A, 'tk-b');
    sendEach.mockResolvedValue({
      successCount: 1,
      failureCount: 0,
      responses: [{}],
    });
    const { push } = pushFor(store);

    await push.sendPushNotification(enabledEvent(PRINCIPAL_A, TENANT_A));

    expect(sendEach).toHaveBeenCalledTimes(1);
    const message = sendEach.mock.calls[0][0] as {
      tokens: string[];
      data: Record<string, string>;
    };
    expect(message.tokens).toEqual(['tk-a']);
    expect(message.tokens).not.toContain('tk-b');
    expect(message.tokens).not.toContain('tk-a-other-tenant');
  });

  it('ADR-012 F17: the wake carries ids only, with no title, body, name or tenant id', async () => {
    const store = fakeStore();
    store.signIn(PRINCIPAL_A, TENANT_A);
    store.register(PRINCIPAL_A, TENANT_A, 'tk-a');
    sendEach.mockResolvedValue({
      successCount: 1,
      failureCount: 0,
      responses: [{}],
    });
    const { push } = pushFor(store);

    await push.sendPushNotification(enabledEvent(PRINCIPAL_A, TENANT_A));

    const message = sendEach.mock.calls[0][0] as {
      data: Record<string, string>;
    };
    expect(message.data).toEqual({
      kind: 'wake',
      category: 'grade',
      notificationId: 'n-7',
    });
    expect(JSON.stringify(message)).not.toMatch(/Ama|Maths|91%|11111111/);
  });

  it('ADR-012 F17: a principal with no tenant-scoped profile is sent nothing and the send is not reported delivered', async () => {
    const store = fakeStore();
    store.signIn(PRINCIPAL_A, null);
    store.register(PRINCIPAL_A, TENANT_A, 'tk-a');
    const { push } = pushFor(store);

    await expect(
      push.sendPushNotification(enabledEvent(PRINCIPAL_A, TENANT_A)),
    ).rejects.toThrow(/No FCM device tokens registered/);
    expect(sendEach).not.toHaveBeenCalled();
  });

  it('ADR-012 F17: unregistering on sign-out deletes only that principal token in that tenant, and the next wake sends nothing', async () => {
    const store = fakeStore();
    store.signIn(PRINCIPAL_A, TENANT_A);
    store.signIn(PRINCIPAL_B, TENANT_A);
    store.register(PRINCIPAL_A, TENANT_A, 'tk-a');
    store.register(PRINCIPAL_B, TENANT_A, 'tk-b');
    const { push, tokens } = pushFor(store);

    await tokens.unregisterDeviceToken(PRINCIPAL_A, 'tk-a');

    // The removal is predicated on A's tenant and A's category only.
    const removal = store.executed[store.executed.length - 1];
    expect(removal.values).toEqual(
      expect.arrayContaining([TENANT_A, `device_tokens_${PRINCIPAL_A}`]),
    );
    expect(removal.values).not.toContain(`device_tokens_${PRINCIPAL_B}`);
    await expect(tokens.getDeviceTokens(PRINCIPAL_A)).resolves.toEqual([]);
    await expect(tokens.getDeviceTokens(PRINCIPAL_B)).resolves.toEqual([
      'tk-b',
    ]);

    await expect(
      push.sendPushNotification(enabledEvent(PRINCIPAL_A, TENANT_A)),
    ).rejects.toThrow(/No FCM device tokens registered/);
    expect(sendEach).not.toHaveBeenCalled();
  });
});
