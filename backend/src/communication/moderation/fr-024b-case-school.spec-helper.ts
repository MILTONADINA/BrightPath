/** The FR-024.b world: reported messages over the named-grant test world. */
import { randomUUID } from 'node:crypto';
import {
  grantWorld,
  matches,
  moduleOver,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type Row,
} from '../../auth/role-grants/named-grant-route.spec-helper';

export { moduleOver, SCHOOL, SIBLING, OTHER_TENANT, type Row };
export const MODERATOR = PERSON;
export const AUTHOR = '30000000-0000-4000-8000-0000000000a1';
export const REPORTER = '30000000-0000-4000-8000-0000000000a2';
export const OTHER_PERSON = '30000000-0000-4000-8000-0000000000a3';
const SENT = new Date('2026-06-01T08:00:00Z');

export interface ReportParts {
  conversationSchool: string | null;
  author?: string;
  reporter?: string;
  participants?: string[];
  former?: string[];
}

export function caseWorld() {
  const world = grantWorld();
  let elevated = false;
  let made = 0;

  const report = (parts: ReportParts): string => {
    const id = randomUUID();
    const conversation = randomUUID();
    const message = randomUUID();
    const author = parts.author ?? AUTHOR;
    const reporter = parts.reporter ?? REPORTER;
    made += 1;
    world.rows('comm_message_reports').push({
      id,
      tenant_id: TENANT,
      conversation_id: conversation,
      message_id: message,
      reporter_id: reporter,
      purpose: 'safeguarding',
      reason_code: 'harassment',
      evidence_digest: 'x'.repeat(40),
      created_at: new Date(SENT.getTime() + made * 1000),
    });
    world.rows('conversation_messages').push({
      id: message,
      tenant_id: TENANT,
      conversation_id: conversation,
      sender_id: author,
      created_at: SENT,
    });
    const member = (user_id: string, left_at: Date | null) =>
      world.rows('conversation_participants').push({
        id: randomUUID(),
        tenant_id: TENANT,
        conversation_id: conversation,
        user_id,
        left_at,
      });
    [author, reporter, ...(parts.participants ?? [])].forEach((user) =>
      member(user, null),
    );
    (parts.former ?? []).forEach((user) => member(user, new Date()));
    if (parts.conversationSchool) {
      world.rows('audit_logs').push({
        id: randomUUID(),
        tenant_id: TENANT,
        action: 'conversation.member.add',
        resource_type: 'conversation',
        resource_id: conversation,
        school_id: parts.conversationSchool,
        created_at: new Date('2026-05-01T00:00:00Z'),
      });
    }
    return id;
  };

  const staffOf = (user: string, school: string, over: Row = {}) =>
    world.grant({
      principal_id: user,
      organization_id: school,
      role: 'teacher',
      ...over,
    });
  const revoke = (row: Row, revoked_at = new Date('2021-01-01')) =>
    world.rows('access_grant_revocations').push({
      id: randomUUID(),
      tenant_id: row.tenant_id,
      grant_id: row.id,
      revoked_at,
    });
  const learnerOf = (user: string, school: string) =>
    world.rows('students').push({
      id: randomUUID(),
      tenant_id: TENANT,
      organization_id: school,
      profile_id: user,
      created_at: new Date('2025-01-01T00:00:00Z'),
      deleted_at: null,
      withdrawal_date: null,
    });

  // The moderator is a member of the sibling school too, so a grant there is live.
  staffOf(MODERATOR, SIBLING);

  // Stands for the two SQL reads the routes make: the case page (the parties
  // are deliberately NOT all excluded here, so the code must) and the elevation.
  Object.assign(world.db, {
    $queryRaw: (
      query: TemplateStringsArray | { strings: string[] },
      ...values: unknown[]
    ) => {
      const sql = ('strings' in query ? query.strings : query).join('?');
      if (sql.includes('auth_mfa_elevations'))
        return Promise.resolve(
          elevated
            ? [
                {
                  factor_id: 'factor-1',
                  elevated_at: new Date(),
                  principal_epoch: 1,
                },
              ]
            : [],
        );
      if (!sql.includes('comm_message_reports')) return Promise.resolve([]);
      const limit = values[values.length - 1] as number;
      const cursor = values.find(
        (value) =>
          typeof value === 'object' && value !== null && 'values' in value,
      ) as { values: unknown[] } | undefined;
      const sorted = world
        .rows('comm_message_reports')
        .filter((row) => matches(row, { tenant_id: TENANT }))
        .sort(
          (a, b) =>
            (b.created_at as Date).getTime() - (a.created_at as Date).getTime(),
        );
      const from = cursor?.values.length
        ? sorted.findIndex((row) => row.id === cursor.values[0]) + 1
        : 0;
      return Promise.resolve(
        sorted.slice(from, from + limit).map((row) => {
          const message = world
            .rows('conversation_messages')
            .find((m) => m.id === row.message_id) as Row;
          return {
            ...row,
            sender_id: message.sender_id,
            sent_at: message.created_at,
          };
        }),
      );
    },
  });

  return {
    ...world,
    tenant: TENANT,
    report,
    staffOf,
    revoke,
    learnerOf,
    stepUp: () => {
      elevated = true;
    },
  };
}

export type CaseWorld = ReturnType<typeof caseWorld>;
