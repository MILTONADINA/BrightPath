import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { roleGrantInvitationPorts } from '../auth/role-grants/role-grant-invitation.ports';
import {
  asRoot,
  grantStoreFake,
  matches,
  OPERATOR,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  seedOperator,
  table,
  TENANT_A,
  TENANT_B,
} from '../auth/role-grants/role-grants.spec-helper';
import { acceptIdentityInvitation } from '../identity/identity-invitation-accept.helper';
import {
  issuePlatformAdministratorInvitation,
  type PlatformInvitationActor,
} from '../identity/platform-administrator-invitation.helper';

/**
 * P2 gap 2 test world (docs/evidence/p2-gap2-admin-leaf-school-20261128.md).
 * One in-memory database stand-in, the ONLY fake: it evaluates the where
 * clauses the real code sends (role-grants.spec-helper `matches`), honours the
 * column defaults the acceptance path relies on (public.users status
 * 'active'), and rolls every table back when a transaction callback throws.
 * School administrators come into existence only through the real paths: the
 * platform operator's invitation (issuePlatformAdministratorInvitation) and
 * the invitee's acceptance (acceptIdentityInvitation with the OWNER-GRANT-001
 * grant template). No grant, role or profile school is seeded for them.
 */
export const ADMIN_S1 = '3a000000-0000-4000-8000-0000000000a1';
export const ADMIN_S2 = '3a000000-0000-4000-8000-0000000000a2';
export const ADMIN_TB = '3a000000-0000-4000-8000-0000000000b1';
export const ASSESS_A = '4a000000-0000-4000-8000-0000000000a1';
export const ASSESS_A2 = '4a000000-0000-4000-8000-0000000000a2';
export const ASSESS_B = '4a000000-0000-4000-8000-0000000000b1';
export const LEARNER_A = '5a000000-0000-4000-8000-0000000000a1';
const LEARNER_A2 = '5a000000-0000-4000-8000-0000000000a2';
const LEARNER_B = '5a000000-0000-4000-8000-0000000000b1';

const INVITEES = [
  {
    id: ADMIN_S1,
    email: 'admin.s1@school.example',
    tenant: TENANT_A,
    school: SCHOOL_A,
  },
  {
    id: ADMIN_S2,
    email: 'admin.s2@school.example',
    tenant: TENANT_A,
    school: SCHOOL_A2,
  },
  {
    id: ADMIN_TB,
    email: 'admin.tb@school.example',
    tenant: TENANT_B,
    school: SCHOOL_B,
  },
] as const;

type Row = Record<string, unknown>;

function updateMany(rows: Row[]) {
  return jest.fn((a: { where: Row; data: Row }) => {
    const hits = rows.filter((r) => matches(r, a.where));
    hits.forEach((r) => Object.assign(r, a.data));
    return Promise.resolve({ count: hits.length });
  });
}

function gradeRows(): {
  definitions: Row[];
  versions: Row[];
  projections: Row[];
  grades: Row[];
} {
  const schools = [
    {
      tenant: TENANT_A,
      school: SCHOOL_A,
      assessment: ASSESS_A,
      learner: LEARNER_A,
    },
    {
      tenant: TENANT_A,
      school: SCHOOL_A2,
      assessment: ASSESS_A2,
      learner: LEARNER_A2,
    },
    {
      tenant: TENANT_B,
      school: SCHOOL_B,
      assessment: ASSESS_B,
      learner: LEARNER_B,
    },
  ];
  const out = {
    definitions: [] as Row[],
    versions: [] as Row[],
    projections: [] as Row[],
    grades: [] as Row[],
  };
  for (const s of schools) {
    const scope = { tenant_id: s.tenant, organization_id: s.school };
    const versionId = randomUUID();
    out.definitions.push({
      id: s.assessment,
      ...scope,
      cohort_id: randomUUID(),
      subject_id: randomUUID(),
    });
    out.versions.push({
      definition_id: s.assessment,
      ...scope,
      max_score: '20',
      version: 1,
    });
    out.projections.push({
      ...scope,
      assessment_id: s.assessment,
      learner_id: s.learner,
      current_version_id: versionId,
      projection_version: 1,
      state: 'PUBLISHED',
    });
    out.grades.push({
      id: versionId,
      ...scope,
      assessment_id: s.assessment,
      learner_id: s.learner,
      version: 1,
      state: 'PUBLISHED',
      source: 'TEACHER',
      value: new Prisma.Decimal('17.5'),
      max_value: new Prisma.Decimal('20'),
      base_version: null,
      supersedes_version_id: null,
      correction_of_version_id: null,
      appeal_id: null,
      reason: null,
      acted_by: randomUUID(),
      acted_at: new Date('2026-11-20T10:00:00.000Z'),
    });
  }
  return out;
}

function hasRows(value: unknown): value is { rows: Row[] } {
  return (
    typeof value === 'object' &&
    value !== null &&
    Array.isArray((value as { rows?: unknown }).rows)
  );
}

function rowTables(store: object): Array<{ rows: Row[] }> {
  return Object.values(store).filter(hasRows);
}

export function gap2World(now: Date = new Date()) {
  const base = grantStoreFake();
  // SEC-059: authenticated subjects also need real-shaped provider session ids.
  const providerSessions = new Map<string, string>(
    INVITEES.map((invitee) => [invitee.id, randomUUID()]),
  );
  seedOperator(base);
  for (const invitee of INVITEES) {
    // A fresh account made by the setup ceremony: no tenant, no school yet.
    base.profiles.rows.push({
      id: invitee.id,
      tenant_id: null,
      organization_id: null,
      school_id: null,
      email: invitee.email,
      status: 'active',
      updated_at: now,
      must_change_password: false,
    });
  }
  Object.assign(base.profiles, { updateMany: updateMany(base.profiles.rows) });
  const invitations = table(
    [],
    [['tenant_id', 'issued_by', 'issue_intent_id']],
  );
  const publicUsers = table([], [['id'], ['email']]);
  Object.assign(publicUsers, {
    // Column defaults of public.users (prisma/schema.prisma: status 'active').
    createMany: jest.fn(
      async (a: { data: Row | Row[]; skipDuplicates?: boolean }) => {
        let count = 0;
        for (const data of [a.data].flat()) {
          try {
            await publicUsers.create({
              data: { status: 'active', deleted_at: null, ...data },
            });
            count += 1;
          } catch (error) {
            if (!a.skipDuplicates) throw error;
          }
        }
        return { count };
      },
    ),
  });
  const grades = gradeRows();
  const store = {
    ...base,
    tenants: table(
      [TENANT_A, TENANT_B].map((id) => ({
        id,
        status: 'active',
        is_active: true,
        subscription_status: 'active',
      })),
      [],
    ),
    tenant_restrictions: table([], []),
    entitlement_suspensions: table([], []),
    tenant_cancellations: table([], []),
    tenant_security_settings: table([], []),
    user_roles: table([], []),
    // Feature 30 FR-075: acceptance looks for the provisioning intent that names
    // this contact; these fixtures were provisioned by none.
    tenant_provisioning_intents: table([], []),
    tenant_owner_records: table([], [['tenant_id']]),
    user_sessions: table([], []),
    public_users: publicUsers,
    identity_invitations: Object.assign(invitations, {
      updateMany: updateMany(invitations.rows),
    }),
    release_authority_boot_installations: table([], [['idempotency_key']]),
    release_control_state: { findUnique: jest.fn(() => Promise.resolve(null)) },
    assessment_definitions: table(grades.definitions, []),
    assessment_definition_versions: table(grades.versions, []),
    assessments: table([], []),
    grade_current_projections: table(grades.projections, []),
    grade_versions: table(grades.grades, []),
    // Boot clock read and the session-elevation read (no elevation row).
    // AUTH-004: the accept transaction also reads the provider-confirmed
    // address of the subject (auth.users, email_confirmed_at IS NOT NULL);
    // every invitee here was made by the setup ceremony, which confirms it.
    $queryRaw: jest.fn((sql: { sql?: string; values?: unknown[] }) => {
      if (sql?.sql?.includes('auth.sessions')) {
        const live = [...providerSessions].some(
          ([userId, sessionId]) =>
            sql.values?.includes(userId) && sql.values?.includes(sessionId),
        );
        return Promise.resolve(live ? [{ not_after: null }] : []);
      }
      if (sql?.sql?.includes('auth.users')) {
        const who = INVITEES.find((i) => sql.values?.includes(i.id));
        return Promise.resolve(who ? [{ email: who.email }] : []);
      }
      return Promise.resolve([{ now: new Date() }]);
    }),
  };
  // Like Prisma, a throw inside the callback rolls every table back.
  store.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) => {
    const tables = rowTables(store);
    const before = tables.map((t) => t.rows.map((r) => ({ ...r })));
    try {
      return await fn(store);
    } catch (error) {
      tables.forEach((t, i) => t.rows.splice(0, t.rows.length, ...before[i]));
      throw error;
    }
  }) as never;
  const tokens: string[] = [];
  const ports = {
    ...roleGrantInvitationPorts(asRoot(store), () => now),
    deliver: (a: { token: string }) => {
      tokens.push(a.token);
      return Promise.resolve('sent' as const);
    },
  };
  const operator: PlatformInvitationActor = {
    principalId: OPERATOR,
    impersonated: false,
    aal2: true,
  };

  /** Operator invites, invitee accepts: both through the real helpers. */
  async function inviteAndAccept(invitee: (typeof INVITEES)[number]) {
    await issuePlatformAdministratorInvitation(
      { prisma: store as never, ports },
      operator,
      invitee.tenant,
      {
        intent_id: randomUUID(),
        leaf_school_id: invitee.school,
        contact_email: invitee.email,
      },
      now,
    );
    const token = tokens[tokens.length - 1];
    return acceptIdentityInvitation(
      { prisma: store as never, ports, refusalFloorMs: 0 },
      {
        subjectId: invitee.id,
        tenantId: null,
        verifiedEmail: invitee.email,
        now,
      },
      { intent_id: randomUUID(), token },
    );
  }

  async function onboardAll() {
    const accepted: Record<
      string,
      { invitation_id: string; grant_id: string }
    > = {};
    for (const invitee of INVITEES)
      accepted[invitee.id] = await inviteAndAccept(invitee);
    return accepted;
  }

  return {
    db: store,
    onboardAll,
    providerSessionId: (userId: string) => providerSessions.get(userId) ?? null,
  };
}

export type Gap2World = ReturnType<typeof gap2World>;
