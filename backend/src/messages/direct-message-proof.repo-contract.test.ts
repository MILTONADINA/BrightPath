/**
 * FR-027 (BP-MESSAGE-DIRECT-001): the direct-message send path over a real
 * PostgreSQL (PGlite) that replays the whole migration chain, so the replay
 * unique index, the relationship SQL and the transaction are the real ones.
 * The operation stays disabled in FIRST_SCHOOL_PORTAL_V1 (OWNER-COMMS-001);
 * nothing here enables or admits it.
 *
 * Reads supabase/migrations, so it is a repository-contract suite
 * (INV-VERIFY-010): run with -c jest.repo-contract.config.js.
 */
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { ForbiddenException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  buildSendPath,
  CHAIN,
  openConversation,
  PEOPLE,
  type PersonKey,
  type ProofDb,
  SCHOOL_A,
  SCHOOL_B,
  SCHOOL_C,
  seedWorld,
  startProofDb,
  T1,
  T2,
} from './direct-message-proof.spec-helper';

jest.setTimeout(240_000);

const saved = { ...process.env };
let db: ProofDb;
let path: Awaited<ReturnType<typeof buildSendPath>>;

beforeAll(async () => {
  process.env.MIGRATIONS_DIR = resolve(
    __dirname,
    '../../../supabase/migrations',
  );
  process.env.PGLITE_REPLAY_MODULE = resolve(
    __dirname,
    '../../../scripts/lib/pglite-whole-chain-replay.mjs',
  );
  db = await startProofDb();
  await seedWorld(db.prisma);
  path = await buildSendPath(db.prisma);
});

afterAll(async () => {
  await db?.stop();
  process.env = { ...saved };
});

beforeEach(async () => {
  await path.settle();
  jest.clearAllMocks();
  for (const table of [
    'notifications',
    'comm_user_blocks',
    'conversations',
    'file_records',
  ])
    await db.prisma.$executeRawUnsafe(`DELETE FROM ${table}`);
});

const run = (sql: string, ...values: unknown[]) =>
  db.prisma.$executeRawUnsafe(sql, ...values);

interface SendOptions {
  tenant?: string;
  clientMessageId?: string;
  content?: string;
  attachmentFileId?: string;
}

function send(sender: PersonKey, conversationId: string, o: SendOptions = {}) {
  return path.service.sendMessage(
    {
      conversationId,
      content: o.content ?? 'Hello',
      clientMessageId: o.clientMessageId ?? randomUUID(),
      attachmentFileId: o.attachmentFileId,
    },
    PEOPLE[sender].id,
    o.tenant ?? T1,
  );
}

/** Rows stored so far, after the started fan-out has finished. */
async function stored() {
  await path.settle();
  const messages = await db.prisma.conversation_messages.findMany();
  const notifications = await db.prisma.notifications.findMany();
  return { messages, notifications };
}

async function expectNothingStored() {
  const { messages, notifications } = await stored();
  expect(messages).toHaveLength(0);
  expect(notifications).toHaveLength(0);
  expect(path.push.sendPushNotification).not.toHaveBeenCalled();
}

/** The refusal, checked to name no person: no id, no name, in any field. */
async function refusal(attempt: Promise<unknown>) {
  const error: unknown = await attempt.then(
    () => {
      throw new Error('the send was accepted');
    },
    (e: unknown) => e,
  );
  const shown =
    error instanceof ForbiddenException
      ? JSON.stringify([error.message, error.getResponse()])
      : error instanceof DomainException
        ? JSON.stringify([error.message, error.code, error.details])
        : undefined;
  expect(shown).toBeDefined();
  for (const person of Object.values(PEOPLE)) {
    expect(shown).not.toContain(person.id);
    expect(shown).not.toContain(person.name);
  }
  return error;
}

const OUTSIDE_RELATIONSHIP =
  'The conversation includes a recipient outside your authorized school relationship';

const pair = (a: PersonKey, b: PersonKey) =>
  openConversation(db.prisma, [{ key: a }, { key: b }]);

function block(blocker: PersonKey, blockee: PersonKey) {
  return db.prisma.comm_user_blocks.create({
    data: {
      tenant_id: T1,
      blocker_id: PEOPLE[blocker].id,
      blockee_id: PEOPLE[blockee].id,
      state: 'active',
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      actor_id: PEOPLE[blocker].id,
    },
  });
}

/** Run `work` with one row changed, then put the column back. */
async function withRow(
  table: string,
  id: string,
  column: 'tenant_id' | 'organization_id' | 'student_id',
  value: string,
  work: () => Promise<void>,
) {
  const [before] = await db.prisma.$queryRawUnsafe<Array<{ v: string }>>(
    `SELECT ${column}::text AS v FROM ${table} WHERE id = $1::uuid`,
    id,
  );
  const set = `UPDATE ${table} SET ${column} = $2::uuid WHERE id = $1::uuid`;
  await run(set, id, value);
  try {
    await work();
  } finally {
    await run(set, id, before.v);
  }
}

/** Run `work` while `who` also holds (or holds instead) another role row. */
async function withExtraRole(
  who: PersonKey,
  role: string,
  tenant: string,
  school: string,
  work: () => Promise<void>,
) {
  const id = randomUUID();
  await run(
    `INSERT INTO user_roles (id, user_id, role, tenant_id, organization_id)
     VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid)`,
    id,
    PEOPLE[who].id,
    role,
    tenant,
    school,
  );
  try {
    await work();
  } finally {
    await run(`DELETE FROM user_roles WHERE id = $1::uuid`, id);
  }
}

async function roleRowId(who: PersonKey): Promise<string> {
  const row = await db.prisma.user_roles.findFirstOrThrow({
    where: { user_id: PEOPLE[who].id },
  });
  return row.id;
}

async function usableFile(school: string, tenant = T1): Promise<string> {
  const id = randomUUID();
  await run(
    `INSERT INTO file_records (id, tenant_id, organization_id, uploaded_by,
       category, path, file_name, lifecycle_state, verified_digest,
       promoted_digest, promoted_object_ref)
     VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 'chat_attachment',
       $5, 'a.png', 'USABLE', 'd', 'd', $5)`,
    id,
    tenant,
    school,
    PEOPLE.parent.id,
    `chat/${id}`,
  );
  return id;
}

const TITLE = 'BP-MESSAGE-DIRECT-001 FR-027';

describe(`${TITLE} a duplicate or lost send stores one message and one notification record`, () => {
  it(`${TITLE} persistence: a retry after a lost response returns the stored message and adds no row or notification`, async () => {
    const conversation = await pair('parent', 'teacher');
    const clientMessageId = randomUUID();
    const first = await send('parent', conversation, { clientMessageId });
    await path.settle();
    const retry = await send('parent', conversation, { clientMessageId });

    const { messages, notifications } = await stored();
    expect(retry.id).toBe(first.id);
    expect(messages.map((m) => m.id)).toEqual([first.id]);
    expect(notifications.map((n) => n.recipient_id)).toEqual([
      PEOPLE.teacher.id,
    ]);
  });

  it(`${TITLE} persistence: two concurrent replays that both pass the pre-check store one message and one notification record`, async () => {
    const conversation = await pair('parent', 'teacher');
    const clientMessageId = randomUUID();
    const original = path.policy.assertCanSend.bind(path.policy);
    let waiting = 0;
    let release: () => void = () => undefined;
    const bothPassed = new Promise<void>((done) => (release = done));
    const gate = jest
      .spyOn(path.policy, 'assertCanSend')
      .mockImplementation(async (c, s, t) => {
        if (++waiting === 2) release();
        await bothPassed;
        return original(c, s, t);
      });
    try {
      const replies = await Promise.all([
        send('parent', conversation, { clientMessageId }),
        send('parent', conversation, { clientMessageId }),
      ]);
      const { messages, notifications } = await stored();
      expect(gate).toHaveBeenCalledTimes(2);
      expect(messages).toHaveLength(1);
      expect(replies.map((r) => r.id)).toEqual([
        messages[0].id,
        messages[0].id,
      ]);
      expect(notifications).toHaveLength(1);
    } finally {
      gate.mockRestore();
    }
  });
});

describe(`${TITLE} a refused send leaves no message and no notification record`, () => {
  it(`${TITLE} unrelated relationship: a teacher who teaches none of the sender's children`, async () => {
    const conversation = await pair('parent', 'unrelated');
    const error = await refusal(send('parent', conversation));
    expect(error).toMatchObject({ message: OUTSIDE_RELATIONSHIP });
    await expectNothingStored();
  });

  it.each([
    ['the sender blocked the recipient', 'parent', 'teacher'],
    ['the recipient blocked the sender', 'teacher', 'parent'],
  ] as const)(
    `${TITLE} blocked participant: %s`,
    async (_label, blocker, blockee) => {
      await block(blocker, blockee);
      const conversation = await pair('parent', 'teacher');
      const error = await refusal(send('parent', conversation));
      expect(error).toMatchObject({ message: 'MESSAGE_RECIPIENT_UNAVAILABLE' });
      await expectNothingStored();
    },
  );

  it(`${TITLE} revoked participant: a sender who left the conversation`, async () => {
    const conversation = await openConversation(db.prisma, [
      { key: 'parent', leftAt: new Date() },
      { key: 'teacher' },
    ]);
    const error = await refusal(send('parent', conversation));
    expect(error).toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    await expectNothingStored();
  });

  it.each([
    ['parent', 'teacher'],
    ['teacher', 'parent'],
  ] as const)(
    `${TITLE} revoked participant: once the guardian is no longer linked to the child, %s can no longer send to %s`,
    async (sender, recipient) => {
      const conversation = await pair(sender, recipient);
      await withRow(
        'student_guardians',
        CHAIN.link,
        'student_id',
        CHAIN.otherStudent,
        async () => {
          const error = await refusal(send(sender, conversation));
          expect(error).toMatchObject({ message: OUTSIDE_RELATIONSHIP });
          await expectNothingStored();
        },
      );
    },
  );

  it(`${TITLE} revoked participant: a participant who left gets no notification record and cannot reload the history`, async () => {
    const conversation = await openConversation(db.prisma, [
      { key: 'parent' },
      { key: 'teacher' },
      { key: 'siblingParent', leftAt: new Date() },
    ]);
    await send('parent', conversation);
    const { notifications } = await stored();
    expect(notifications.map((n) => n.recipient_id)).toEqual([
      PEOPLE.teacher.id,
    ]);
    await expect(
      path.conversations.verifyCurrentReader(
        conversation,
        PEOPLE.siblingParent.id,
        T1,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
  });

  it(`${TITLE} unsafe content: only the allowlisted form reaches the row and the notification`, async () => {
    const conversation = await pair('parent', 'teacher');
    await send('parent', conversation, {
      content: 'hi<script>alert(1)</script><img src=x onerror=alert(2)>',
    });
    const { messages, notifications } = await stored();
    expect(notifications).toHaveLength(1);
    for (const text of [messages[0].content, notifications[0].body]) {
      expect(text).toContain('hi');
      expect(text).not.toMatch(/<script|onerror|alert/i);
    }
  });

  it.each([
    ['uploaded in a sibling school', SCHOOL_B, T1],
    ['uploaded in another tenant', SCHOOL_C, T2],
  ])(
    `${TITLE} attachment failure: a file %s is refused`,
    async (_label, school, tenant) => {
      const file = await usableFile(school, tenant);
      const conversation = await pair('parent', 'teacher');
      const error = await refusal(
        send('parent', conversation, { attachmentFileId: file }),
      );
      expect(error).toMatchObject({
        code: ErrorCode.MESSAGE_ATTACHMENT_NOT_ACCEPTED,
      });
      await expectNothingStored();
    },
  );

  it(`${TITLE} attachment failure: a file already linked to another message rolls the whole send back`, async () => {
    const file = await usableFile(SCHOOL_A);
    const conversation = await pair('parent', 'teacher');
    const first = await send('parent', conversation, {
      attachmentFileId: file,
    });
    await path.settle();
    const error = await refusal(
      send('parent', conversation, { attachmentFileId: file }),
    );
    expect(error).toMatchObject({
      code: ErrorCode.MESSAGE_ATTACHMENT_NOT_ACCEPTED,
    });
    const { messages, notifications } = await stored();
    expect(messages.map((m) => m.id)).toEqual([first.id]);
    expect(notifications).toHaveLength(1);
  });
});

describe(`${TITLE} another tenant`, () => {
  it(`${TITLE} tenant: a related parent and teacher, and a head of department, are accepted in both directions`, async () => {
    for (const [sender, recipient] of [
      ['parent', 'teacher'],
      ['teacher', 'parent'],
      ['hod', 'parent'],
    ] as const) {
      await expect(
        send(sender, await pair(sender, recipient)),
      ).resolves.toMatchObject({ content: 'Hello' });
    }
    expect((await stored()).notifications).toHaveLength(3);
  });

  it(`${TITLE} tenant: a sender acting in another tenant is refused even with a participant row in this one`, async () => {
    const conversation = await pair('foreign', 'parent');
    const error = await refusal(send('foreign', conversation, { tenant: T2 }));
    expect(error).toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    await expectNothingStored();
  });

  it(`${TITLE} tenant: a recipient whose account is another tenant's is refused even when a role row and an assignment claim them`, async () => {
    await withExtraRole('foreign', 'teacher', T1, SCHOOL_A, async () => {
      await withRow(
        'class_subjects',
        CHAIN.teacherSubject,
        'tenant_id',
        T1,
        async () => {
          await run(
            `UPDATE class_subjects SET teacher_id = $2::uuid WHERE id = $1::uuid`,
            CHAIN.teacherSubject,
            PEOPLE.foreign.id,
          );
          try {
            const conversation = await pair('parent', 'foreign');
            const error = await refusal(send('parent', conversation));
            expect(error).toMatchObject({ message: OUTSIDE_RELATIONSHIP });
            await expectNothingStored();
          } finally {
            await run(
              `UPDATE class_subjects SET teacher_id = $2::uuid WHERE id = $1::uuid`,
              CHAIN.teacherSubject,
              PEOPLE.teacher.id,
            );
          }
        },
      );
    });
  });

  it(`${TITLE} tenant: a participant row of another tenant is never addressed or notified`, async () => {
    const conversation = await openConversation(db.prisma, [
      { key: 'parent' },
      { key: 'teacher' },
      { key: 'foreign', tenant: T2 },
    ]);
    await send('parent', conversation);
    expect((await stored()).notifications.map((n) => n.recipient_id)).toEqual([
      PEOPLE.teacher.id,
    ]);
  });

  it(`${TITLE} tenant: a role the sender holds in another tenant gives no reach to an unrelated teacher here`, async () => {
    await withExtraRole('parent', 'admin', T2, SCHOOL_C, async () => {
      const conversation = await pair('parent', 'unrelated');
      await refusal(send('parent', conversation));
      await expectNothingStored();
    });
  });

  it(`${TITLE} tenant: a role the recipient holds in another tenant does not lift the relationship check`, async () => {
    await withExtraRole('unrelated', 'admin', T2, SCHOOL_C, async () => {
      const conversation = await pair('parent', 'unrelated');
      await refusal(send('parent', conversation));
      await expectNothingStored();
    });
  });

  it(`${TITLE} tenant: a teaching role held only in another tenant does not make a recipient the learner's teacher`, async () => {
    const teacherRole = await roleRowId('teacher');
    await withExtraRole('teacher', 'hod', T1, SCHOOL_A, async () => {
      await withRow('user_roles', teacherRole, 'tenant_id', T2, async () => {
        const conversation = await pair('parent', 'teacher');
        await refusal(send('parent', conversation));
        await expectNothingStored();
      });
    });
  });

  it.each([
    ['parent', 'teacher', 'guardians', CHAIN.guardian],
    ['parent', 'teacher', 'student_guardians', CHAIN.link],
    ['parent', 'teacher', 'students', CHAIN.student],
    ['parent', 'teacher', 'student_enrollments', CHAIN.enrollment],
    ['parent', 'teacher', 'class_sections', CHAIN.section],
    ['parent', 'teacher', 'class_subjects', CHAIN.teacherSubject],
    ['teacher', 'parent', 'class_subjects', CHAIN.teacherSubject],
    ['teacher', 'parent', 'student_enrollments', CHAIN.enrollment],
    ['teacher', 'parent', 'students', CHAIN.student],
    ['teacher', 'parent', 'student_guardians', CHAIN.link],
    ['teacher', 'parent', 'guardians', CHAIN.guardian],
    ['hod', 'parent', 'hod_assignments', CHAIN.hodAssignment],
    ['hod', 'parent', 'departments', CHAIN.department],
    ['hod', 'parent', 'subjects', CHAIN.subject],
    ['hod', 'parent', 'student_enrollments', CHAIN.enrollment],
    ['hod', 'parent', 'students', CHAIN.student],
    ['hod', 'parent', 'student_guardians', CHAIN.link],
    ['hod', 'parent', 'guardians', CHAIN.guardian],
  ] as const)(
    `${TITLE} tenant: %s to %s is refused when the %s row of the relationship belongs to another tenant`,
    async (sender, recipient, table, id) => {
      const conversation = await pair(sender, recipient);
      await withRow(table, id, 'tenant_id', T2, async () => {
        const error = await refusal(send(sender, conversation));
        expect(error).toMatchObject({ message: OUTSIDE_RELATIONSHIP });
        await expectNothingStored();
      });
    },
  );

  it(`${TITLE} tenant: hod to parent is refused when every class_subjects row belongs to another tenant`, async () => {
    const conversation = await pair('hod', 'parent');
    await run(`UPDATE class_subjects SET tenant_id = $1::uuid`, T2);
    try {
      await refusal(send('hod', conversation));
      await expectNothingStored();
    } finally {
      await run(`UPDATE class_subjects SET tenant_id = $1::uuid`, T1);
    }
  });
});

describe(`${TITLE} another school of the same tenant`, () => {
  it.each([
    ['siblingParent', 'teacher'],
    ['siblingTeacher', 'parent'],
  ] as const)(
    `${TITLE} school: a sender of another school (%s to %s) is refused`,
    async (sender, recipient) => {
      const conversation = await pair(sender, recipient);
      const error = await refusal(send(sender, conversation));
      expect(error).toMatchObject({ message: OUTSIDE_RELATIONSHIP });
      await expectNothingStored();
    },
  );

  it.each([
    ['parent', 'siblingTeacher'],
    ['teacher', 'siblingParent'],
    ['hod', 'siblingParent'],
  ] as const)(
    `${TITLE} school: a recipient of another school (%s to %s) is refused`,
    async (sender, recipient) => {
      const conversation = await pair(sender, recipient);
      const error = await refusal(send(sender, conversation));
      expect(error).toMatchObject({ message: OUTSIDE_RELATIONSHIP });
      await expectNothingStored();
    },
  );

  it.each([
    ['departments', CHAIN.department, 'parent'],
    ['students', CHAIN.student, 'siblingParent'],
  ] as const)(
    `${TITLE} school: a head of department scoped to another school is refused when only the %s row is theirs`,
    async (table, id, recipient) => {
      const hodRole = await roleRowId('hod');
      const conversation = await pair('hod', recipient);
      await withRow('user_roles', hodRole, 'organization_id', SCHOOL_B, () =>
        withRow(table, id, 'organization_id', SCHOOL_B, async () => {
          const error = await refusal(send('hod', conversation));
          expect(error).toMatchObject({ message: OUTSIDE_RELATIONSHIP });
          await expectNothingStored();
        }),
      );
    },
  );
});

/**
 * One way the product records that a teacher teaches a learner. Each is made
 * the only one in turn, for a teacher (or head of department) who has no other,
 * so a tenant predicate on its rows has nothing to hide behind.
 */
interface TeachingPath {
  path: string;
  add: string;
  remove: string;
  /** Rows of this path that the relationship must find in the sender's tenant. */
  rows: ReadonlyArray<readonly [table: string, id: string]>;
}

const staffRow = ['staff', CHAIN.branchStaff] as const;
const sectionRow = ['class_sections', CHAIN.section] as const;
const branchSubjectRow = ['subjects', CHAIN.branchSubject] as const;

const sectionTeacher = (value: string) =>
  `UPDATE class_sections SET class_teacher_id = ${value}
    WHERE id = '${CHAIN.section}'`;

const TEACHER_PATHS: TeachingPath[] = [
  {
    path: "the section's class teacher by staff record",
    add: sectionTeacher(`'${CHAIN.branchStaff}'`),
    remove: sectionTeacher('NULL'),
    rows: [staffRow, sectionRow],
  },
  {
    path: "the section's class teacher by account",
    add: sectionTeacher(`'${PEOPLE.branchTeacher.id}'`),
    remove: sectionTeacher('NULL'),
    rows: [sectionRow],
  },
  {
    path: 'the class teacher',
    add: `UPDATE classes SET class_teacher_id = '${CHAIN.branchStaff}'
           WHERE id = '${CHAIN.klass}'`,
    remove: `UPDATE classes SET class_teacher_id = NULL
              WHERE id = '${CHAIN.klass}'`,
    rows: [['classes', CHAIN.klass], staffRow, sectionRow],
  },
  {
    path: 'a timetable entry',
    add: `INSERT INTO timetable_entries (id, tenant_id, timetable_id,
             class_section_id, subject_id, teacher_id, day_of_week,
             period_number, start_time, end_time)
           VALUES ('${CHAIN.timetableEntry}', '${T1}', '${CHAIN.timetable}',
             '${CHAIN.section}', '${CHAIN.branchSubject}',
             '${CHAIN.branchStaff}', 'monday', 1, '08:00', '09:00')`,
    remove: `DELETE FROM timetable_entries
              WHERE id = '${CHAIN.timetableEntry}'`,
    rows: [
      ['timetable_entries', CHAIN.timetableEntry],
      ['timetables', CHAIN.timetable],
      staffRow,
    ],
  },
  {
    path: 'a subject assignment',
    add: `INSERT INTO subject_assignments (id, tenant_id, class_id, subject_id,
             teacher_user_id, academic_year_id)
           VALUES ('${CHAIN.subjectAssignment}', '${T1}', '${CHAIN.klass}',
             '${CHAIN.branchSubject}', '${PEOPLE.branchTeacher.id}',
             '${CHAIN.year}')`,
    remove: `DELETE FROM subject_assignments
              WHERE id = '${CHAIN.subjectAssignment}'`,
    rows: [['subject_assignments', CHAIN.subjectAssignment], sectionRow],
  },
  {
    path: 'a staff subject assignment',
    add: `INSERT INTO staff_subject_assignments (id, tenant_id, staff_id,
             subject_id, class_id, academic_year_id)
           VALUES ('${CHAIN.staffAssignment}', '${T1}', '${CHAIN.branchStaff}',
             '${CHAIN.branchSubject}', '${CHAIN.klass}', '${CHAIN.year}')`,
    remove: `DELETE FROM staff_subject_assignments
              WHERE id = '${CHAIN.staffAssignment}'`,
    rows: [
      ['staff_subject_assignments', CHAIN.staffAssignment],
      staffRow,
      sectionRow,
    ],
  },
];

/** The same records, read for the department that owns the subject. */
const HOD_PATHS: TeachingPath[] = TEACHER_PATHS.filter((p) =>
  p.path.endsWith('subject assignment'),
).map((p) => ({
  ...p,
  path: `${p.path} in the department`,
  rows: [...p.rows.filter((row) => row !== staffRow), branchSubjectRow],
}));

const onPath = async (p: TeachingPath, work: () => Promise<void>) => {
  await run(p.add);
  try {
    await work();
  } finally {
    await run(p.remove);
  }
};

const directions = [
  ...TEACHER_PATHS.flatMap((p) => [
    { p, sender: 'parent', recipient: 'branchTeacher' } as const,
    { p, sender: 'branchTeacher', recipient: 'parent' } as const,
  ]),
  ...HOD_PATHS.map(
    (p) => ({ p, sender: 'branchHod', recipient: 'parent' }) as const,
  ),
];

describe(`${TITLE} every teaching path stays inside the tenant`, () => {
  it.each(
    directions.map((d) => [d.sender, d.recipient, d.p.path, d.p] as const),
  )(
    `${TITLE} tenant: %s to %s is accepted through %s alone`,
    async (sender, recipient, _name, p) => {
      const conversation = await pair(sender, recipient);
      await onPath(p, async () => {
        await expect(send(sender, conversation)).resolves.toMatchObject({
          content: 'Hello',
        });
        await path.settle();
      });
    },
  );

  it.each(
    directions.flatMap((d) =>
      d.p.rows.map(
        ([table, id]) =>
          [d.sender, d.recipient, d.p.path, table, d.p, id] as const,
      ),
    ),
  )(
    `${TITLE} tenant: %s to %s through %s is refused when the %s row belongs to another tenant`,
    async (sender, recipient, _name, table, p, id) => {
      const conversation = await pair(sender, recipient);
      await onPath(p, () =>
        withRow(table, id, 'tenant_id', T2, async () => {
          const error = await refusal(send(sender, conversation));
          expect(error).toMatchObject({ message: OUTSIDE_RELATIONSHIP });
          await expectNothingStored();
        }),
      );
    },
  );

  it.each(['teacher', 'hod'] as const)(
    `${TITLE} tenant: %s to another tenant's account recorded as the learner's guardian is refused`,
    async (sender) => {
      const guardian = randomUUID();
      await run(
        `INSERT INTO guardians (id, tenant_id, user_id, first_name, last_name,
           phone_primary)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'G', 'Guardian',
           '+254700000002')`,
        guardian,
        T1,
        PEOPLE.foreign.id,
      );
      await run(
        `INSERT INTO student_guardians (tenant_id, student_id, guardian_id,
           relationship)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'parent')`,
        T1,
        CHAIN.student,
        guardian,
      );
      try {
        await withExtraRole('foreign', 'parent', T1, SCHOOL_A, async () => {
          const conversation = await pair(sender, 'foreign');
          const error = await refusal(send(sender, conversation));
          expect(error).toMatchObject({ message: OUTSIDE_RELATIONSHIP });
          await expectNothingStored();
        });
      } finally {
        await run(`DELETE FROM guardians WHERE id = $1::uuid`, guardian);
      }
    },
  );

  it.each(['teacher', 'hod'] as const)(
    `${TITLE} tenant: %s to parent is refused when the parent role for this school belongs to another tenant`,
    async (sender) => {
      const parentRole = await roleRowId('parent');
      // A second parent row, at the sibling school, keeps the recipient
      // classified as a parent without authorising them for this learner.
      // Re-stamp first: a role is unique per person, role and tenant.
      await withRow('user_roles', parentRole, 'tenant_id', T2, () =>
        withExtraRole('parent', 'parent', T1, SCHOOL_B, async () => {
          const conversation = await pair(sender, 'parent');
          const error = await refusal(send(sender, conversation));
          expect(error).toMatchObject({ message: OUTSIDE_RELATIONSHIP });
          await expectNothingStored();
        }),
      );
    },
  );
});
