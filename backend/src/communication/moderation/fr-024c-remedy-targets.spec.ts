/**
 * features/feature-09 FR-024.c: restore targets are picked from the case. Real
 * guard chain; only the session and the database are replaced. The moderator
 * holds `access_grants` rows only (no `user_roles` row).
 */
import {
  Logger,
  Module,
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { MfaPolicyGuard } from '../../auth/mfa-policy.guard';
import { CommunicationModule } from '../communication.module';
import {
  caseWorld,
  moduleOver,
  AUTHOR,
  MODERATOR,
  OTHER_PERSON,
  REPORTER,
  SCHOOL,
  SIBLING,
  type CaseWorld,
  type ReportParts,
  type Row,
} from './fr-024b-case-school.spec-helper';

jest.setTimeout(300_000);

const RESTORE = 'communication.moderation.restore';
const RECIPIENT = '30000000-0000-4000-8000-0000000000b1';
const LEFT = '30000000-0000-4000-8000-0000000000b2';
const FILE = '40000000-0000-4000-8000-0000000000f1';
const GUARDIAN = '40000000-0000-4000-8000-0000000000c1';
const LINK = '40000000-0000-4000-8000-0000000000d1';

describe('FR-024.c restore targets are read from the case', () => {
  let app: INestApplication | undefined;
  let world: CaseWorld;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  beforeEach(() => {
    world = caseWorld();
    world.stepUp();
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  /** A case taken to a resolved appeal, with everything a remedy can name. */
  const resolvedCase = (
    outcome: 'upheld' | 'overturned' = 'upheld',
    parts: Partial<ReportParts> = {},
  ): string => {
    const id = world.report({
      conversationSchool: SCHOOL,
      participants: [RECIPIENT],
      former: [LEFT],
      ...parts,
    });
    const report = world
      .rows('comm_message_reports')
      .find((row) => row.id === id) as Row;
    const message = world
      .rows('conversation_messages')
      .find((row) => row.id === report.message_id) as Row;
    message.attachments = [{ fileId: FILE }];
    world.rows('guardians').push({
      id: GUARDIAN,
      tenant_id: world.tenant,
      user_id: RECIPIENT,
    });
    world.rows('comm_recipient_relationships').push({
      id: LINK,
      tenant_id: world.tenant,
      person_ref: GUARDIAN,
      purpose: 'guardian_messaging',
    });
    const decision = randomUUID();
    [
      { id: decision, seq: 1, kind: 'DECISION', outcome: 'violation' },
      { id: randomUUID(), seq: 2, kind: 'APPEAL', outcome: 'filed' },
      { id: randomUUID(), seq: 3, kind: 'OUTCOME', outcome },
    ].forEach((step) =>
      world.rows('comm_moderation_steps').push({
        ...step,
        tenant_id: world.tenant,
        report_id: id,
        actor_id: OTHER_PERSON,
        reasons: 'x',
        created_at: new Date(),
      }),
    );
    return decision;
  };
  // Global guards run before the controller's SupabaseGuard; the session is
  // supplied first, as the bearer or cookie intake does in production.
  const read = async (decision: string, user: Row = {}) => {
    await app?.close();
    const session: CanActivate = {
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: Row }>().user = {
          sub: MODERATOR,
          tenant_id: world.tenant,
          sessionId: 'session-1',
          ...user,
        };
        return true;
      },
    };
    @Module({
      providers: [
        { provide: APP_GUARD, useValue: session },
        { provide: APP_GUARD, useClass: MfaPolicyGuard },
      ],
    })
    class GlobalChain {}
    app = await moduleOver(world, [CommunicationModule, GlobalChain], {
      sessionId: 'session-1',
      ...user,
    });
    return request(app.getHttpServer() as Parameters<typeof request>[0]).get(
      `/communication/moderation/decisions/${decision}/remedy-targets`,
    );
  };

  it('lists the case targets for a stored restore holder, naming no one', async () => {
    world.named(RESTORE);
    const res = await read(resolvedCase());
    expect(res.status).toBe(200);
    const targets = res.body.data as {
      kind: string;
      target_ref: string;
      label: string;
      purpose: string | null;
    }[];
    const refs = (kind: string) =>
      targets
        .filter((t) => t.kind === kind)
        .map((t) => t.target_ref)
        .sort();
    expect(refs('participant_access')).toEqual([AUTHOR]);
    expect(refs('message_visibility')).toEqual(
      [REPORTER, RECIPIENT, LEFT].sort(),
    );
    expect(refs('file_access')).toEqual([FILE]);
    expect(refs('recipient_relationship')).toEqual([LINK]);
    expect(
      targets.find((t) => t.kind === 'recipient_relationship')?.purpose,
    ).toBe('guardian_messaging');
    expect(targets.find((t) => t.target_ref === LEFT)?.label).toContain(
      'left the conversation',
    );
    const labels = targets.map((t) => t.label).join('|');
    expect(labels).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}/i);
    expect(res.body.complete).toBe(true);
  });

  it('the restoration accepts the listed targets on the same chain', async () => {
    world.named(RESTORE);
    const decision = resolvedCase();
    const listed = (await read(decision)).body.data as {
      kind: string;
      target_ref: string;
      purpose: string | null;
    }[];
    const done = await request(
      app!.getHttpServer() as Parameters<typeof request>[0],
    )
      .post(`/communication/moderation/decisions/${decision}/restorations`)
      .send({
        intent_id: randomUUID(),
        reasons: 'appeal upheld',
        remedies: listed.map(({ kind, target_ref, purpose }) => ({
          kind,
          target_ref,
          ...(purpose ? { purpose } : {}),
        })),
      });
    expect(done.status).toBe(201);
    const results = done.body.remedies.map((r: { result: string }) => r.result);
    expect(results).toHaveLength(listed.length);
    expect(results).not.toContain('not_restored_not_in_case');
  });

  it('says the list is incomplete when a source exceeds its bound', async () => {
    world.named(RESTORE);
    const many = Array.from({ length: 101 }, () => randomUUID());
    const res = await read(resolvedCase('upheld', { participants: many }));
    expect(res.status).toBe(200);
    expect(res.body.complete).toBe(false);
  });

  it('refuses without the grant, at another school and in a support session', async () => {
    const decision = resolvedCase();
    expect((await read(decision)).status).toBe(403);
    world.named(RESTORE, { organization_id: SIBLING });
    expect((await read(decision)).status).toBe(404);
    world.named(RESTORE);
    expect((await read(decision, { actorSub: OTHER_PERSON })).status).toBe(403);
  });

  it('refuses a party to the message', async () => {
    world.named(RESTORE);
    const res = await read(
      resolvedCase('upheld', { participants: [MODERATOR] }),
    );
    expect(res.status).toBe(403);
  });

  it('refuses a case with no successful appeal', async () => {
    world.named(RESTORE);
    const res = await read(resolvedCase('overturned'));
    expect(res.status).toBe(409);
    expect(JSON.stringify(res.body)).toContain(
      'MODERATION_APPEAL_NOT_SUCCESSFUL',
    );
  });

  it('a stale second factor refuses with the step-up, and after it the list is read', async () => {
    world = caseWorld();
    world.named(RESTORE);
    const decision = resolvedCase();
    const refused = await read(decision);
    expect(refused.status).toBe(403);
    expect(JSON.stringify(refused.body)).toMatch(
      /SECURITY\.STEP_UP\.REQUIRED|MFA_REQUIRED/,
    );
    world.stepUp();
    expect((await read(decision)).status).toBe(200);
  });
});
