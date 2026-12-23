/**
 * Shared fixtures for the FR-027 (BP-MESSAGE-DIRECT-001) persistence, tenant
 * and school proofs. Two tenants, two sibling schools in the first, and the
 * real send path over a real PostgreSQL holding the migration chain. Only the
 * push provider, the queue, the file store and the capability grant are stood
 * in: no capability is granted in the product (the operation stays disabled).
 */
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { Test } from '@nestjs/testing';
import { CommunicationSettingsService } from '../communication/communication-settings.service';
import {
  COMM_CAPABILITY_GRANTS,
  type CommCapabilityGrantSource,
} from '../communication/outbox/comm-capability-grants';
import { ConsentQueuedRecheckService } from '../consents/consent-queued-recheck.service';
import { FilesStorageService } from '../files/files-storage.service';
import { NotificationDeliveryService } from '../notifications/notification-delivery.service';
import { NotificationPushService } from '../notifications/notification-push.service';
import { NotificationService } from '../notifications/notification.service';
import { DependentProcessingGate } from '../privacy-rights/dependent-processing-gate.helper';
import { PrismaService } from '../prisma/prisma.service';
import { QueueService } from '../queues/queue.service';
import { ConversationSendPolicyService } from './conversation-send-policy.service';
import { MessagesConversationsService } from './messages-conversations.service';
import { MessagesSendService } from './messages-send.service';

export const T1 = '10000000-0000-4000-8000-000000000001';
export const T2 = '10000000-0000-4000-8000-000000000002';
export const SCHOOL_A = '20000000-0000-4000-8000-00000000000a';
export const SCHOOL_B = '20000000-0000-4000-8000-00000000000b';
export const SCHOOL_C = '20000000-0000-4000-8000-00000000000c';

const uid = (n: number) =>
  `30000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** Every person, named so that a leak of any name or id is detectable. */
export const PEOPLE = {
  parent: { id: uid(1), tenant: T1, school: SCHOOL_A, name: 'Pat Parentone' },
  teacher: { id: uid(2), tenant: T1, school: SCHOOL_A, name: 'Tess Teachera' },
  unrelated: {
    id: uid(3),
    tenant: T1,
    school: SCHOOL_A,
    name: 'Uri Unrelated',
  },
  siblingTeacher: {
    id: uid(4),
    tenant: T1,
    school: SCHOOL_B,
    name: 'Sia Siblingb',
  },
  siblingParent: {
    id: uid(5),
    tenant: T1,
    school: SCHOOL_B,
    name: 'Sol Parentb',
  },
  foreign: { id: uid(6), tenant: T2, school: SCHOOL_C, name: 'Fay Foreignc' },
  hod: { id: uid(7), tenant: T1, school: SCHOOL_A, name: 'Hal Hodhead' },
  /** Teaches nothing until a test records one teaching path for them. */
  branchTeacher: {
    id: uid(8),
    tenant: T1,
    school: SCHOOL_A,
    name: 'Bea Branchteach',
  },
  /** Heads a department whose subject no class section has yet. */
  branchHod: {
    id: uid(9),
    tenant: T1,
    school: SCHOOL_A,
    name: 'Bo Branchhead',
  },
} as const;

export type PersonKey = keyof typeof PEOPLE;

/** Ids of the rows that make the relationship chain, for targeted mutation. */
export const CHAIN = {
  guardian: uid(101),
  siblingGuardian: uid(102),
  student: uid(103),
  link: uid(104),
  siblingLink: uid(105),
  year: uid(106),
  level: uid(107),
  klass: uid(108),
  section: uid(109),
  enrollment: uid(110),
  subject: uid(111),
  teacherSubject: uid(112),
  siblingSubject: uid(113),
  department: uid(114),
  hodAssignment: uid(115),
  otherSubject: uid(116),
  /** A child nobody teaches: where a moved guardian link points. */
  otherStudent: uid(117),
  branchStaff: uid(201),
  timetable: uid(202),
  timetableEntry: uid(203),
  subjectAssignment: uid(204),
  staffAssignment: uid(205),
  branchDepartment: uid(206),
  branchHodAssignment: uid(207),
  branchSubject: uid(208),
};

export interface ProofDb {
  prisma: PrismaService;
  stop(): Promise<void>;
}

/** The real PrismaService over `pg`, against the migration chain in PGlite. */
export async function startProofDb(): Promise<ProofDb> {
  const child = spawn(
    process.execPath,
    [join(__dirname, 'direct-message-proof-pglite.server.mjs')],
    { stdio: ['pipe', 'pipe', 'inherit'], env: process.env },
  );
  const port = await new Promise<number>((resolve, reject) => {
    let buffer = '';
    child.once('error', reject);
    child.once('exit', () => reject(new Error('PGlite server exited early')));
    child.stdout.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      if (!buffer.includes('\n')) return;
      resolve(Number(buffer.split('\n')[0]));
    });
  });
  process.env.DATABASE_URL = `postgresql://postgres@127.0.0.1:${port}/postgres`;
  process.env.PG_POOL_MAX = '1';
  const prisma = new PrismaService();
  await prisma.$connect();
  return {
    prisma,
    stop: async () => {
      await prisma.$disconnect();
      child.removeAllListeners('exit');
      child.stdin.end();
      await new Promise<void>((resolve) => {
        if (child.exitCode !== null) resolve();
        else child.once('exit', () => resolve());
      });
    },
  };
}

/**
 * The migration-replay stand-in for Supabase's `auth.users` holds only what the
 * migrations touch. The send path reads the author row through Prisma, which
 * selects every column of the provider table, so add the rest (all nullable).
 */
function addProviderUserColumns(prisma: PrismaService) {
  return prisma.$executeRaw`
    ALTER TABLE auth.users
      ADD COLUMN IF NOT EXISTS instance_id uuid,
      ADD COLUMN IF NOT EXISTS invited_at timestamptz,
      ADD COLUMN IF NOT EXISTS confirmation_sent_at timestamptz,
      ADD COLUMN IF NOT EXISTS recovery_sent_at timestamptz,
      ADD COLUMN IF NOT EXISTS email_change_sent_at timestamptz,
      ADD COLUMN IF NOT EXISTS phone_confirmed_at timestamptz,
      ADD COLUMN IF NOT EXISTS phone_change_sent_at timestamptz,
      ADD COLUMN IF NOT EXISTS confirmed_at timestamptz,
      ADD COLUMN IF NOT EXISTS reauthentication_sent_at timestamptz,
      ADD COLUMN IF NOT EXISTS confirmation_token varchar(255),
      ADD COLUMN IF NOT EXISTS recovery_token varchar(255),
      ADD COLUMN IF NOT EXISTS email_change_token_new varchar(255),
      ADD COLUMN IF NOT EXISTS email_change varchar(255),
      ADD COLUMN IF NOT EXISTS phone_change varchar(255),
      ADD COLUMN IF NOT EXISTS phone_change_token varchar(255),
      ADD COLUMN IF NOT EXISTS email_change_token_current varchar(255),
      ADD COLUMN IF NOT EXISTS reauthentication_token varchar(255),
      ADD COLUMN IF NOT EXISTS is_super_admin boolean,
      ADD COLUMN IF NOT EXISTS email_change_confirm_status smallint DEFAULT 0`;
}

export async function seedWorld(prisma: PrismaService): Promise<void> {
  await addProviderUserColumns(prisma);
  for (const [id, slug] of [
    [T1, 'fr027-one'],
    [T2, 'fr027-two'],
  ])
    await prisma.$executeRaw`INSERT INTO tenants (id, name, type, slug, country_code)
       VALUES (${id}::uuid, ${slug}, 'school', ${slug}, 'KE')`;
  for (const [id, tenant, name] of [
    [SCHOOL_A, T1, 'School A'],
    [SCHOOL_B, T1, 'School B'],
    [SCHOOL_C, T2, 'School C'],
  ])
    // A school organization and its one school profile commit together.
    await prisma.$transaction([
      prisma.$executeRaw`INSERT INTO organizations (id, tenant_id, name, type)
         VALUES (${id}::uuid, ${tenant}::uuid, ${name}, 'school')`,
      prisma.$executeRaw`INSERT INTO schools (tenant_id, organization_id, name)
         VALUES (${tenant}::uuid, ${id}::uuid, ${name})`,
    ]);
  for (const p of Object.values(PEOPLE)) {
    await prisma.$executeRaw`INSERT INTO auth.users (id, email) VALUES (${p.id}::uuid, ${`${p.id}@example.test`})
       ON CONFLICT (id) DO NOTHING`;
    // The legacy `users` mirror that guardians, staff and notifications key on.
    await prisma.$executeRaw`INSERT INTO users (id, tenant_id, email, first_name, last_name)
       VALUES (${p.id}::uuid, ${p.tenant}::uuid, ${`${p.id}@example.test`}, 'Test', 'Person')
       ON CONFLICT (id) DO NOTHING`;
    await prisma.$executeRaw`INSERT INTO profiles (id, tenant_id, organization_id, full_name)
       VALUES (${p.id}::uuid, ${p.tenant}::uuid, ${p.school}::uuid, ${p.name})
       ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id,
         organization_id = EXCLUDED.organization_id,
         full_name = EXCLUDED.full_name`;
  }
  await seedRoles(prisma);
  await seedRelationships(prisma);
}

async function seedRoles(prisma: PrismaService): Promise<void> {
  const roles: Array<[PersonKey, string]> = [
    ['parent', 'parent'],
    ['teacher', 'teacher'],
    ['unrelated', 'teacher'],
    ['siblingTeacher', 'teacher'],
    ['siblingParent', 'parent'],
    ['foreign', 'teacher'],
    ['hod', 'hod'],
    ['branchTeacher', 'teacher'],
    ['branchHod', 'hod'],
  ];
  for (const [key, role] of roles) {
    const p = PEOPLE[key];
    await prisma.$executeRaw`INSERT INTO user_roles (user_id, role, tenant_id, organization_id)
       VALUES (${p.id}::uuid, ${role}, ${p.tenant}::uuid, ${p.school}::uuid)`;
  }
}

/**
 * One child in school A. `parent` and `siblingParent` are both linked guardians;
 * `teacher` and `siblingTeacher` both teach the section; only the schools on
 * their role rows differ. `unrelated` teaches nothing.
 */
async function seedRelationships(prisma: PrismaService): Promise<void> {
  for (const [id, key] of [
    [CHAIN.guardian, 'parent'],
    [CHAIN.siblingGuardian, 'siblingParent'],
  ] as const)
    await prisma.$executeRaw`INSERT INTO guardians (id, tenant_id, user_id, first_name, last_name,
         phone_primary)
       VALUES (${id}::uuid, ${T1}::uuid, ${PEOPLE[key].id}::uuid, 'G', 'Guardian', '+254700000000')`;
  await prisma.$executeRaw`INSERT INTO students (id, tenant_id, organization_id, admission_number,
       first_name, last_name)
     VALUES (${CHAIN.student}::uuid, ${T1}::uuid, ${SCHOOL_A}::uuid, 'A-1', 'Child', 'One')`;
  await prisma.$executeRaw`INSERT INTO students (id, tenant_id, organization_id, admission_number,
       first_name, last_name)
     VALUES (${CHAIN.otherStudent}::uuid, ${T1}::uuid, ${SCHOOL_A}::uuid, 'A-2', 'Child', 'Two')`;
  for (const [id, guardian] of [
    [CHAIN.link, CHAIN.guardian],
    [CHAIN.siblingLink, CHAIN.siblingGuardian],
  ])
    await prisma.$executeRaw`INSERT INTO student_guardians (id, tenant_id, student_id, guardian_id,
         relationship)
       VALUES (${id}::uuid, ${T1}::uuid, ${CHAIN.student}::uuid, ${guardian}::uuid, 'parent')`;
  await prisma.$executeRaw`INSERT INTO academic_years (id, tenant_id, name, start_date, end_date,
       status)
     VALUES (${CHAIN.year}::uuid, ${T1}::uuid, '2026', '2026-01-01', '2026-12-31', 'active')`;
  await prisma.$executeRaw`INSERT INTO grade_levels (id, tenant_id, name, code, level,
       education_level)
     VALUES (${CHAIN.level}::uuid, ${T1}::uuid, 'G1', 'G1', 1, 'primary')`;
  await prisma.$executeRaw`INSERT INTO classes (id, tenant_id, organization_id, academic_year_id,
       grade_level_id, name)
     VALUES (${CHAIN.klass}::uuid, ${T1}::uuid, ${SCHOOL_A}::uuid, ${CHAIN.year}::uuid, ${CHAIN.level}::uuid, '1A')`;
  await prisma.$executeRaw`INSERT INTO class_sections (id, tenant_id, class_id, name, is_active)
     VALUES (${CHAIN.section}::uuid, ${T1}::uuid, ${CHAIN.klass}::uuid, '1A', TRUE)`;
  await prisma.$executeRaw`INSERT INTO student_enrollments (id, tenant_id, student_id,
       academic_year_id, grade_level_id, class_section_id, enrollment_date,
       status)
     VALUES (${CHAIN.enrollment}::uuid, ${T1}::uuid, ${CHAIN.student}::uuid, ${CHAIN.year}::uuid, ${CHAIN.level}::uuid, ${CHAIN.section}::uuid,
       '2026-01-05', 'active')`;
  await prisma.$executeRaw`INSERT INTO departments (id, tenant_id, organization_id, name)
     VALUES (${CHAIN.department}::uuid, ${T1}::uuid, ${SCHOOL_A}::uuid, 'Sciences')`;
  await prisma.$executeRaw`INSERT INTO subjects (id, tenant_id, name, code, department_id)
     VALUES (${CHAIN.subject}::uuid, ${T1}::uuid, 'Science', 'SCI', ${CHAIN.department}::uuid)`;
  // One teacher per subject in a section, so the sibling teacher has their own.
  await prisma.$executeRaw`INSERT INTO subjects (id, tenant_id, name, code)
     VALUES (${CHAIN.otherSubject}::uuid, ${T1}::uuid, 'Art', 'ART')`;
  await prisma.$executeRaw`INSERT INTO hod_assignments (id, tenant_id, department_id, user_id,
       start_date)
     VALUES (${CHAIN.hodAssignment}::uuid, ${T1}::uuid, ${CHAIN.department}::uuid, ${PEOPLE.hod.id}::uuid, '2026-01-01')`;
  for (const [id, key, subject] of [
    [CHAIN.teacherSubject, 'teacher', CHAIN.subject],
    [CHAIN.siblingSubject, 'siblingTeacher', CHAIN.otherSubject],
  ] as const)
    await prisma.$executeRaw`INSERT INTO class_subjects (id, tenant_id, class_section_id, subject_id,
         teacher_id)
       VALUES (${id}::uuid, ${T1}::uuid, ${CHAIN.section}::uuid, ${subject}::uuid, ${PEOPLE[key].id}::uuid)`;
  await seedPathRecords(prisma);
}

/** What the single-path tests point at; none of it relates anyone by itself. */
async function seedPathRecords(prisma: PrismaService): Promise<void> {
  await prisma.$executeRaw`INSERT INTO staff (id, tenant_id, organization_id, user_id, staff_number,
       employee_type, designation, gender, phone, hire_date)
     VALUES (${CHAIN.branchStaff}::uuid, ${T1}::uuid, ${SCHOOL_A}::uuid, ${PEOPLE.branchTeacher.id}::uuid, 'S-1', 'teaching',
       'Teacher', 'female', '+254700000001', '2026-01-01')`;
  await prisma.$executeRaw`INSERT INTO timetables (id, tenant_id, organization_id, academic_year_id,
       name, type, effective_from, is_active)
     VALUES (${CHAIN.timetable}::uuid, ${T1}::uuid, ${SCHOOL_A}::uuid, ${CHAIN.year}::uuid, 'Main', 'class',
       '2026-01-01', TRUE)`;
  await prisma.$executeRaw`INSERT INTO departments (id, tenant_id, organization_id, name)
     VALUES (${CHAIN.branchDepartment}::uuid, ${T1}::uuid, ${SCHOOL_A}::uuid, 'Languages')`;
  await prisma.$executeRaw`INSERT INTO subjects (id, tenant_id, name, code, department_id)
     VALUES (${CHAIN.branchSubject}::uuid, ${T1}::uuid, 'French', 'FRE', ${CHAIN.branchDepartment}::uuid)`;
  await prisma.$executeRaw`INSERT INTO hod_assignments (id, tenant_id, department_id, user_id,
       start_date)
     VALUES (${CHAIN.branchHodAssignment}::uuid, ${T1}::uuid, ${CHAIN.branchDepartment}::uuid, ${PEOPLE.branchHod.id}::uuid, '2026-01-01')`;
}

/** A direct conversation whose participant rows carry the given tenants. */
export async function openConversation(
  prisma: PrismaService,
  members: Array<{ key: PersonKey; tenant?: string; leftAt?: Date }>,
): Promise<string> {
  const id = randomUUID();
  await prisma.$executeRaw`INSERT INTO conversations (id, tenant_id, type) VALUES (${id}::uuid, ${T1}::uuid, 'direct')`;
  for (const m of members) {
    await prisma.conversation_participants.create({
      data: {
        tenant_id: m.tenant ?? T1,
        conversation_id: id,
        user_id: PEOPLE[m.key].id,
        left_at: m.leftAt ?? null,
      },
    });
  }
  return id;
}

/** `grants` defaults to a grant stood in; pass the product's own to see it. */
export async function buildSendPath(
  prisma: PrismaService,
  grants: CommCapabilityGrantSource = {
    isGranted: () => Promise.resolve(true),
  },
) {
  const push = {
    sendPushNotification: jest.fn().mockResolvedValue(null),
  };
  const moduleRef = await Test.createTestingModule({
    providers: [
      MessagesSendService,
      MessagesConversationsService,
      ConversationSendPolicyService,
      CommunicationSettingsService,
      NotificationDeliveryService,
      DependentProcessingGate,
      { provide: PrismaService, useValue: prisma },
      {
        provide: NotificationService,
        useFactory: (delivery: NotificationDeliveryService) => ({
          sendNotification: delivery.sendNotification.bind(delivery),
        }),
        inject: [NotificationDeliveryService],
      },
      { provide: NotificationPushService, useValue: push },
      { provide: QueueService, useValue: {} },
      {
        provide: FilesStorageService,
        useValue: {
          getSignedDownloadUrl: () => Promise.resolve('https://signed.test/x'),
        },
      },
      { provide: ConsentQueuedRecheckService, useValue: {} },
      { provide: COMM_CAPABILITY_GRANTS, useValue: grants },
    ],
  }).compile();
  const service = moduleRef.get(MessagesSendService);
  const conversations = moduleRef.get(MessagesConversationsService);
  const policy = moduleRef.get(ConversationSendPolicyService);
  const notified = jest.spyOn(service, 'notifyConversationParticipants');
  /** The fan-out is fire-and-forget in the service; wait for what it started. */
  const settle = async () => {
    await Promise.allSettled(
      notified.mock.results.map((r): unknown => r.value),
    );
  };
  return { service, conversations, policy, push, settle };
}
