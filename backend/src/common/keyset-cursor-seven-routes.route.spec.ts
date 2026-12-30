// API-PAGE-AC-002 through the seven reachable routes BY NAME: real controllers,
// services, list helpers and authorization guards. Only SupabaseGuard is
// stubbed, to say who is signed in. The operator-chain holder has access_grants
// rows and no user_roles row. The Prisma double is wrapped as PrismaService
// wraps its client.
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { applyAssessmentSoftDelete } from '../assessments/assessment-soft-delete.proxy';
import { AssessmentsReadController } from '../assessments/assessments-read.controller';
import { AssessmentsService } from '../assessments/assessments.service';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import {
  ADMIN,
  SCHOOL_A,
  SCHOOL_A2,
  TENANT_A,
  TENANT_B,
  grantStoreFake,
  seedGrant,
} from '../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { LearnerBatchController } from '../enrollments/learner-batch/learner-batch.controller';
import { LearnerBatchService } from '../enrollments/learner-batch/learner-batch.service';
import { FinanceStudentsController } from '../finance/finance-students.controller';
import { FinanceStudentsService } from '../finance/finance-students.service';
import { MessagesConversationsController } from '../messages/messages-conversations.controller';
import { MessagesConversationsService } from '../messages/messages-conversations.service';
import { MessagesReadService } from '../messages/messages-read.service';
import { MessagesService } from '../messages/messages.service';
import { NotificationRecordsService } from '../notifications/notification-records.service';
import { NotificationController } from '../notifications/notification.controller';
import { NotificationService } from '../notifications/notification.service';
import { OnboardingOtpService } from '../onboarding/onboarding-otp.service';
import { OnboardingController } from '../onboarding/onboarding.controller';
import { OnboardingService } from '../onboarding/onboarding.service';
import { PrismaService } from '../prisma/prisma.service';
import { applyCallerCursorScope } from './keyset-cursor-scope.helper';
import {
  cursorNaming,
  type FakeRow,
  fakeTable,
} from './testing/scoped-cursor-fake.spec-helper';

const uuid = (group: string, n: number) =>
  `${group.repeat(8)}-0000-4000-8000-${String(n).padStart(12, '0')}`;
const NOBODY = uuid('9', 9);
const at = (day: number) => new Date(Date.UTC(2026, 0, day));

/** Own rows 1..5 (list order 1 first), then a foreign tenant and a sibling. */
function world(group: string, own: Record<string, unknown>, sibling: object) {
  return [
    ...[1, 2, 3, 4, 5].map((n) => ({
      id: uuid(group, n),
      tenant_id: TENANT_A,
      created_at: at(20 - n),
      ...structuredClone(own),
    })),
    {
      ...structuredClone(own),
      id: uuid(group, 8),
      tenant_id: TENANT_B,
      created_at: at(17),
    },
    {
      ...structuredClone(own),
      id: uuid(group, 7),
      tenant_id: TENANT_A,
      created_at: at(17),
      ...sibling,
    },
  ] as FakeRow[];
}

function tables() {
  const membership = (user_id: string) => ({
    tenant_id: TENANT_A,
    user_id,
    left_at: null as Date | null,
  });
  const conversations = world(
    '1',
    { is_archived: false, conversation_messages: [] },
    { conversation_participants: [membership(uuid('e', 1))] },
  ).map((row, index) => ({
    ...row,
    last_message_at: row.created_at,
    conversation_participants:
      index === 6 ? row.conversation_participants : [membership(ADMIN)],
  })) as FakeRow[];
  const notifications = world(
    '2',
    { recipient_id: ADMIN, deleted_at: null, status: 'sent', body: 'b' },
    { recipient_id: uuid('e', 1) },
  );
  const students = world(
    '3',
    {
      organization_id: SCHOOL_A,
      deleted_at: null,
      profile_id: null,
      organizations: { tenant_id: TENANT_A },
    },
    { organization_id: SCHOOL_A2 },
  );
  const assessments = world(
    '4',
    {
      deleted_at: null,
      classes: { tenant_id: TENANT_A, organization_id: SCHOOL_A },
    },
    { classes: { tenant_id: TENANT_A, organization_id: SCHOOL_A2 } },
  ).map((row) => ({ ...row, due_date: row.created_at }));
  const onboarding = world('5', { user_id: ADMIN }, { user_id: uuid('e', 1) });
  const sections = world(
    '6',
    {
      is_active: true,
      classes: { tenant_id: TENANT_A, organization_id: SCHOOL_A },
    },
    { classes: { tenant_id: TENANT_A, organization_id: SCHOOL_A2 } },
  ).map((row, index) => ({ ...row, name: `Section ${index}` }));
  return {
    conversations,
    notifications,
    students,
    assessments,
    onboarding,
    sections,
  };
}

describe('API-PAGE-AC-002: the seven reachable list routes', () => {
  let app: INestApplication;
  let rows: ReturnType<typeof tables>;

  beforeEach(async () => {
    rows = tables();
    const grants = grantStoreFake();
    seedGrant(grants, { role: 'school_administrator' });
    seedGrant(grants, { role: 'finance_approver' });
    const none = () => fakeTable([]);
    const prisma = applyAssessmentSoftDelete(
      applyCallerCursorScope({
        ...requestSnapshotReads({ tenantId: TENANT_A }),
        access_grants: grants.access_grants,
        access_grant_revocations: grants.access_grant_revocations,
        organizations: grants.organizations,
        conversations: fakeTable(rows.conversations),
        conversation_participants: none(),
        comm_user_blocks: none(),
        notifications: fakeTable(rows.notifications),
        students: fakeTable(rows.students),
        assessments: fakeTable(rows.assessments),
        // FR-021: the list also reads definitions; this school has none.
        assessment_definitions: none(),
        onboarding_state: fakeTable(rows.onboarding),
        academic_years: none(),
        class_sections: fakeTable(rows.sections),
      }),
    ) as never as PrismaService;
    const unused = {} as never;
    const module = await Test.createTestingModule({
      controllers: [
        AssessmentsReadController,
        LearnerBatchController,
        FinanceStudentsController,
        MessagesConversationsController,
        NotificationController,
        OnboardingController,
      ],
      providers: [
        { provide: PrismaService, useValue: prisma },
        {
          provide: AssessmentsService,
          useValue: new AssessmentsService(prisma, unused),
        },
        {
          provide: LearnerBatchService,
          useValue: new LearnerBatchService(prisma),
        },
        {
          provide: FinanceStudentsService,
          useValue: new FinanceStudentsService(prisma),
        },
        {
          provide: MessagesService,
          useValue: new MessagesService(
            unused,
            unused,
            new MessagesReadService(
              prisma,
              new MessagesConversationsService(prisma, unused),
            ),
            unused,
          ),
        },
        {
          provide: NotificationService,
          useValue: new NotificationService(
            // The push sub-service only boots Firebase; no push is sent here.
            { onModuleInit: () => undefined } as never,
            unused,
            unused,
            new NotificationRecordsService(prisma),
            unused,
            prisma,
          ),
        },
        {
          provide: OnboardingService,
          useValue: new OnboardingService(
            prisma,
            unused,
            unused,
            new OnboardingOtpService(prisma, unused, unused, unused),
            unused,
          ),
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest().user = {
            sub: ADMIN,
            tenant_id: TENANT_A,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true }));
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  const get = async (path: string, query: Record<string, string | number>) => {
    const response = await request(app.getHttpServer()).get(path).query(query);
    return { status: response.status, body: response.body };
  };
  const listed = (body: { data: { id: string }[] }) =>
    body.data.map((row) => row.id);

  /** The four routes that page on the codec cursor. */
  const closed = [
    {
      route: 'GET /messages/conversations',
      path: '/messages/conversations',
      group: '1',
      leaves: () => void (rows.conversations[2].is_archived = true),
    },
    {
      route: 'GET /notifications',
      path: '/notifications',
      group: '2',
      leaves: () => void (rows.notifications[2].deleted_at = at(1)),
    },
    {
      route: 'GET /finance/students/list-for-statements',
      path: '/finance/students/list-for-statements',
      group: '3',
      // This list is oldest first.
      order: [5, 4, 3, 2, 1],
      leaves: () => void (rows.students[2].deleted_at = at(1)),
    },
    {
      route: 'GET /assessments',
      path: '/assessments',
      group: '4',
      leaves: () => void (rows.assessments[2].deleted_at = at(1)),
    },
  ];

  describe.each(closed)('$route', ({ path, group, leaves, order }) => {
    const sequence = () =>
      (order ?? [1, 2, 3, 4, 5]).map((n) => uuid(group, n));

    it('refuses a foreign-tenant and a sibling cursor exactly as an unknown id', async () => {
      const unknown = await get(path, { after: cursorNaming(NOBODY) });
      expect(unknown.status).toBe(400);
      for (const n of [8, 7]) {
        expect(
          await get(path, { after: cursorNaming(uuid(group, n)) }),
        ).toEqual(unknown);
      }
    });

    it('keeps the rest of the list when the first unseen row changes state', async () => {
      const [a, b, , d, e] = sequence();
      const first = await get(path, { limit: 2 });
      expect(first.status).toBe(200);
      expect(listed(first.body)).toEqual([a, b]);
      leaves();
      const second = await get(path, {
        limit: 10,
        after: first.body.meta.nextCursor,
      });
      expect(second.status).toBe(200);
      expect(listed(second.body)).toEqual([d, e]);
      expect(second.body.meta.hasMore).toBe(false);
    });
  });

  it('GET /messages/conversations answers an error, not an empty page, when the caller left the first unseen conversation', async () => {
    const first = await get('/messages/conversations', { limit: 2 });
    const members = rows.conversations[2].conversation_participants;
    (members as { left_at: Date | null }[])[0].left_at = at(1);
    const second = await get('/messages/conversations', {
      limit: 2,
      after: first.body.meta.nextCursor,
    });
    expect(second.status).toBe(400);
    expect(second.body.message).toBe('Invalid pagination cursor');
  });

  it('GET /notifications?unreadOnly=true keeps the rest when the first unseen row is read', async () => {
    const query = { unreadOnly: 'true', limit: 2 };
    const first = await get('/notifications', query);
    rows.notifications[2].status = 'read';
    const second = await get('/notifications', {
      ...query,
      limit: 10,
      after: first.body.meta.nextCursor,
    });
    expect(listed(second.body)).toEqual([uuid('2', 4), uuid('2', 5)]);
  });

  // These three page on a bare row id. The onboarding lists are scoped by the
  // user alone, so row 7 (another user's) is their one foreign row.
  describe.each(['/onboarding/state', '/onboarding/status'])(
    'GET %s',
    (path) => {
      it("refuses another user's id as an unknown one and continues from an own id", async () => {
        const unknown = await get(path, { cursor: NOBODY });
        expect(unknown.status).toBe(400);
        expect(unknown.body.message).toBe('Invalid pagination cursor');
        expect(await get(path, { cursor: uuid('5', 7) })).toEqual(unknown);
        const own = await get(path, { cursor: uuid('5', 3) });
        expect(listed(own.body)).toEqual([uuid('5', 4), uuid('5', 5)]);
      });
    },
  );

  describe('GET /enrollments/batches/options', () => {
    const options = (after: string) =>
      get('/enrollments/batches/options', {
        organization_id: SCHOOL_A,
        sections_after: after,
      });

    it('refuses foreign and sibling ids as an unknown one and continues from an own id', async () => {
      const unknown = await options(NOBODY);
      expect(unknown.status).toBe(400);
      expect(unknown.body.message).toBe('Invalid pagination cursor');
      for (const n of [8, 7]) {
        expect(await options(uuid('6', n))).toEqual(unknown);
      }
      const own = await options(uuid('6', 3));
      expect(own.body.class_sections.map((s: { id: string }) => s.id)).toEqual([
        uuid('6', 4),
        uuid('6', 5),
      ]);
    });
  });
});
