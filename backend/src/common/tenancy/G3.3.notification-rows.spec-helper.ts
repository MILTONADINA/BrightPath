/**
 * INV-TENANCY-099: the three notification inbox rows. Each route is decided by
 * the session guard and then by the handler's own where clause, which names the
 * recipient and the tenant. The real controller and records service run over a
 * double that applies the where the backend sends.
 */
import { NotificationController } from '../../notifications/notification.controller';
import { NotificationRecordsService } from '../../notifications/notification-records.service';
import { NotificationInboxQueryDto } from '../../notifications/dto/notification-inbox-query.dto';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import {
  ADMIN_A,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import {
  fromModule,
  NAMES_SIBLING,
  requireHandler,
  same,
  SESSION_ID,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';
import { sessionGuard } from './G3.3.self-rows.spec-helper';

const OWN = '00000000-0000-4000-8000-00000000f001';
const OWN_ELSEWHERE = '00000000-0000-4000-8000-00000000f002';
const ANOTHER_ACCOUNT = '00000000-0000-4000-8000-00000000f003';

function inbox() {
  const row = (id: string, recipient: string, tenant: string) => ({
    id,
    recipient_id: recipient,
    tenant_id: tenant,
    deleted_at: null,
    status: 'sent',
    subject: 'subject',
    body: 'body',
    type: 'info',
    channel: 'push',
    metadata: {},
    created_at: new Date('2026-12-01T00:00:00Z'),
  });
  const store = table(
    [
      row(OWN, PRINCIPAL_A1, TENANT_A),
      row(OWN_ELSEWHERE, PRINCIPAL_A1, TENANT_B),
      row(ANOTHER_ACCOUNT, ADMIN_A, TENANT_A),
    ],
    [],
  );
  const update = async (args: {
    where: Record<string, unknown>;
    data: Record<string, unknown>;
  }) => {
    const hit = await store.findFirst({ where: args.where });
    if (!hit) throw new Error('RECORD_NOT_FOUND');
    store.rows
      .filter((r) => r.id === hit.id)
      .forEach((r) => Object.assign(r, args.data));
    return hit;
  };
  const statusOf = (id: string) =>
    store.rows.filter((r) => r.id === id).map((r) => r.status);
  return { prisma: { notifications: { ...store, update } }, statusOf };
}

export const proveNotificationInbox: Prover = async (route) => {
  requireHandler(
    route,
    NotificationController,
    'getNotifications',
    'getUnreadCount',
    'markAsRead',
  );
  const guard = await sessionGuard(route);
  const { prisma, statusOf } = inbox();
  const controller = await fromModule(NotificationController, prisma, [
    NotificationRecordsService,
  ]);
  const caller = (extra: Extra = {}) => sessionRequest(route, extra).user;
  const foreign: Extra = {
    user: { sub: PRINCIPAL_A1, tenant_id: TENANT_B, sessionId: SESSION_ID },
  };
  const read = async (extra: Extra = {}): Promise<string> => {
    if (route.handler.name === 'getUnreadCount') {
      const answer = await controller.getUnreadCount(caller(extra));
      return `count=${answer.count}`;
    }
    const answer = await controller.getNotifications(
      caller(extra),
      new NotificationInboxQueryDto(),
    );
    return `ids=${answer.data.map((item) => item.id).join(',')}`;
  };
  const mark = async (id: string) => {
    const answer = await controller.markAsRead(id, caller());
    return `read=${answer.read} status=${statusOf(id).join(',')}`;
  };

  if (route.handler.name === 'markAsRead') {
    return {
      actual: {
        ...guard.actual,
        anotherAccount: await mark(ANOTHER_ACCOUNT),
        foreignTenant: await mark(OWN_ELSEWHERE),
        positive: await mark(OWN),
      },
      expected: {
        ...guard.expected,
        anotherAccount: 'read=false status=sent',
        foreignTenant: 'read=false status=sent',
        positive: 'read=true status=read',
      },
    };
  }
  const counted = route.handler.name === 'getUnreadCount';
  const own = counted ? 'count=1' : `ids=${OWN}`;
  const actual: Record<string, string> = { positive: await read() };
  for (const [name, extra] of Object.entries(NAMES_SIBLING))
    actual[name] = await read(extra);
  actual.otherTenantSession = await read(foreign);
  return {
    actual: { ...guard.actual, ...actual },
    expected: {
      ...guard.expected,
      positive: own,
      ...same(Object.keys(NAMES_SIBLING), own),
      otherTenantSession: counted ? 'count=1' : `ids=${OWN_ELSEWHERE}`,
    },
  };
};
