/**
 * features/feature-31 FR-029 rules 1 and 5: group management through the real
 * routes. The manager holds `access_grants` rows only; SupabaseGuard only
 * supplies the session. Members carry a `user_roles` row, because a recipient
 * without one is refused on this tree (a role-label case for members, not for
 * the manager's admission).
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  OTHER_TENANT,
  PERSON,
  refusals,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { RealTimeMessagesModule } from './messages.module';

jest.setTimeout(120_000);

const MANAGE = 'communication.group.manage';
const COLLEAGUE = '30000000-0000-4000-8000-000000000011';
const SECOND = '30000000-0000-4000-8000-000000000012';
const ELSEWHERE = '30000000-0000-4000-8000-000000000013';
const GROUP = '60000000-0000-4000-8000-000000000001';
const JOINED = new Date('2026-01-01T00:00:00Z');

const profile = (id: string, organization_id: string): Row => ({
  id,
  tenant_id: TENANT,
  organization_id,
  status: 'active',
  archived_at: null,
});
const role = (user_id: string, name = 'teacher'): Row => ({
  id: `role-${user_id}-${name}`,
  tenant_id: TENANT,
  user_id,
  role: name,
  school_id: SCHOOL,
});
const member = (user_id: string): Row => ({
  id: `member-${user_id}`,
  tenant_id: TENANT,
  conversation_id: GROUP,
  user_id,
  role: 'member',
  joined_at: JOINED,
  created_at: JOINED,
  left_at: null,
  conversations: { type: 'group', created_by: PERSON },
});

function world(extraRoles: Row[] = [], members: Row[] = []): GrantWorld {
  const built = grantWorld({
    user_roles: [role(COLLEAGUE), role(SECOND), role(ELSEWHERE), ...extraRoles],
    conversations: members.length
      ? [{ id: GROUP, tenant_id: TENANT, type: 'group', created_by: PERSON }]
      : [],
    conversation_participants: members,
  });
  built.rows('profiles')[0].organization_id = SCHOOL;
  built
    .rows('profiles')
    .push(
      profile(COLLEAGUE, SCHOOL),
      profile(SECOND, SCHOOL),
      profile(ELSEWHERE, SIBLING),
    );
  return built;
}

const rowsOf = (built: GrantWorld, name: string) => built.rows(name);

async function call(
  built: GrantWorld,
  send: (server: ReturnType<INestApplication['getHttpServer']>) => request.Test,
  user: Row = {},
) {
  const app = await moduleOver(built, [RealTimeMessagesModule], user);
  try {
    return await send(app.getHttpServer());
  } finally {
    await app.close();
  }
}

const create =
  (ids: string[]) =>
  (server: unknown): request.Test =>
    request(server as never)
      .post('/conversations')
      .send({ type: 'group', name: 'Staff room', participant_ids: ids });
const add =
  (ids: string[]) =>
  (server: unknown): request.Test =>
    request(server as never)
      .post(`/conversations/${GROUP}/participants`)
      .send({ userIds: ids });
const remove =
  (id: string) =>
  (server: unknown): request.Test =>
    request(server as never).delete(
      `/conversations/${GROUP}/participants/${id}`,
    );

const seeded = () => [member(PERSON), member(COLLEAGUE)];

const writes = (built: GrantWorld) => ({
  conversations: rowsOf(built, 'conversations').length,
  members: rowsOf(built, 'conversation_participants').filter(
    (row) => !row.left_at,
  ).length,
  audit: rowsOf(built, 'audit_logs').length,
});

describe('FR-029 rule 1: a stored named grant manages a group', () => {
  it('admits a grant-only holder to create a group, with its record', async () => {
    const built = world();
    built.named(MANAGE);
    const response = await call(built, create([COLLEAGUE, SECOND]));
    expect(response.status).toBe(201);
    expect(writes(built)).toEqual({ conversations: 1, members: 3, audit: 3 });
    expect(rowsOf(built, 'user_roles').some((r) => r.user_id === PERSON)).toBe(
      false,
    );
  });

  it('admits the holder to add and to remove a member', async () => {
    const built = world([], seeded());
    built.named(MANAGE);
    expect((await call(built, add([SECOND]))).status).toBe(200);
    expect((await call(built, remove(COLLEAGUE))).status).toBe(200);
    expect(rowsOf(built, 'audit_logs').map((r) => r.action)).toEqual([
      'conversation.member.add',
      'conversation.member.remove',
    ]);
  });

  it.each(refusals(MANAGE))(
    'refuses create, add and remove with %s, although the person created the group',
    async (_label, arrange) => {
      for (const send of [
        create([COLLEAGUE]),
        add([SECOND]),
        remove(COLLEAGUE),
      ]) {
        const built = world([], seeded());
        arrange(built);
        const before = writes(built);
        expect((await call(built, send)).status).toBe(403);
        expect(writes(built)).toEqual(before);
      }
    },
  );

  it('refuses a support session that holds the grant', async () => {
    for (const send of [
      create([COLLEAGUE]),
      add([SECOND]),
      remove(COLLEAGUE),
    ]) {
      const built = world([], seeded());
      built.named(MANAGE);
      const before = writes(built);
      const response = await call(built, send, {
        impersonationSessionId: 'support-1',
      });
      expect(response.status).toBe(403);
      expect(writes(built)).toEqual(before);
    }
  });

  it.each(['student', 'parent'])(
    'refuses a %s who holds the grant',
    async (name) => {
      for (const send of [
        create([COLLEAGUE]),
        add([SECOND]),
        remove(COLLEAGUE),
      ]) {
        const built = world([role(PERSON, name)], seeded());
        built.named(MANAGE);
        const before = writes(built);
        expect((await call(built, send)).status).toBe(403);
        expect(writes(built)).toEqual(before);
      }
    },
  );

  it('still lets a member leave with no grant', async () => {
    const built = world([], seeded());
    expect((await call(built, remove(PERSON))).status).toBe(200);
  });
});

describe('FR-029 rule 5: every member belongs to the group school', () => {
  it('refuses a group or an addition that names another school', async () => {
    for (const send of [create([COLLEAGUE, ELSEWHERE]), add([ELSEWHERE])]) {
      const built = world([], seeded());
      built.named(MANAGE);
      const before = writes(built);
      expect((await call(built, send)).status).toBe(403);
      expect(writes(built)).toEqual(before);
    }
  });

  it.each([
    ['moved to another school', { organization_id: SIBLING }],
    ['has no school on record', { organization_id: null }],
    ['belongs to another tenant now', { tenant_id: OTHER_TENANT }],
  ])(
    'refuses every read by a member who %s, and lists no group',
    async (_label, moved) => {
      // The group is the colleague's, so the person is an ordinary member.
      const built = world(
        [],
        [member(PERSON), member(COLLEAGUE)].map((row) => ({
          ...row,
          conversations: { type: 'group', created_by: COLLEAGUE },
        })),
      );
      rowsOf(built, 'conversations')[0].created_by = COLLEAGUE;
      const history = (server: unknown) =>
        request(server as never).get(`/conversations/${GROUP}/messages`);
      expect((await call(built, history)).status).toBe(200);

      Object.assign(rowsOf(built, 'profiles')[0], moved);
      expect((await call(built, history)).status).toBe(403);
      const detail = await call(built, (server) =>
        request(server as never).get(`/messages/conversations/${GROUP}`),
      );
      expect(detail.status).toBe(403);
    },
  );
});
