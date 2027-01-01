import { randomUUID } from 'crypto';
import { AuditService } from '../../audit/audit.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import type { SubmitRecruitmentApplicationDto } from '../../recruitment/recruitment-application.dto';
import { RecruitmentApplicationVersionsService } from '../../recruitment/recruitment-application-versions.service';
import { RecruitmentApplicationsService } from '../../recruitment/recruitment-applications.service';
import {
  RecruitmentFileContract,
  type RecruitmentFileState,
} from '../../recruitment/recruitment-file-contract';
import {
  APPLICATION_FIELD_ALLOWLIST,
  SUBMISSION_SIDE_EFFECTS,
} from '../../recruitment/recruitment-policy.helper';
import type { RequisitionActor } from '../../recruitment/recruitment-requisition-model.helper';

// The live grant read under the school lock and the evidence row are proved
// through the routes (recruitment-write-authority and whole-way specs).
jest.mock('../../recruitment/recruitment-live-grant.helper', () => ({
  ...jest.requireActual<object>(
    '../../recruitment/recruitment-live-grant.helper',
  ),
  assertRecruitmentGrantNow: jest.fn(() => Promise.resolve()),
  recruitmentGrantHeldNow: jest.fn(() => Promise.resolve(true)),
}));

// D3 primitive anchors for BPA-RECRUITMENT (features/feature-32-recruitment.md,
// US-32.2 / FR-011..FR-014; BP-RECRUITMENT-DATA-MINIMIZATION-AC-001 and AC-002).
// The real submission and version services run against an in-memory store of
// the recruitment tables only. Any other table (users, accounts, staff,
// offers, payees, user_roles, messages) throws on access, so submission that
// created anything beyond the application would fail.

const TENANT = 'tenant-1';
const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '0b000000-0000-4000-8000-00000000000b';
const ACTOR = '5c000000-0000-4000-8000-00000000000c';
const REQUISITION = '3e000000-0000-4000-8000-000000000003';
const SUPERSEDED_REQUISITION = '3e000000-0000-4000-8000-000000000006';
const WITHDRAWN_REQUISITION = '3e000000-0000-4000-8000-000000000007';
const SUBMIT_INTENT = '5a1e0000-0000-4000-8000-000000000301';
const SECOND_INTENT = '5a1e0000-0000-4000-8000-000000000302';
const CORRECT_INTENT = '5a1e0000-0000-4000-8000-000000000303';
const WITHDRAW_INTENT = '5a1e0000-0000-4000-8000-000000000304';
const FILE_INTENT = '5a1e0000-0000-4000-8000-000000000305';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

const MINIMUM_FIELDS = {
  full_name: 'Applicant One',
  contact_email: 'applicant.one@example.test',
  qualifications: 'Diploma in Education',
  availability: 'Immediately',
};

function submission(
  overrides: Partial<SubmitRecruitmentApplicationDto> = {},
): SubmitRecruitmentApplicationDto {
  return {
    intent_id: SUBMIT_INTENT,
    fields: { ...MINIMUM_FIELDS },
    ...overrides,
  };
}

function requisitionRow(id: string, status: string, org = SCHOOL_A): Row {
  return {
    id,
    tenant_id: TENANT,
    organization_id: org,
    status,
    revision: 3,
  };
}

/** File contract double: only references registered as usable are admitted. */
class FakeFileContract extends RecruitmentFileContract {
  readonly states = new Map<string, RecruitmentFileState>();
  usability(
    _tenantId: string,
    _organizationId: string,
    reference: string,
  ): Promise<RecruitmentFileState> {
    return Promise.resolve(
      this.states.get(reference) ?? { authorized: false, status: 'unknown' },
    );
  }
}

function createStore() {
  let state = {
    requisitions: [
      requisitionRow(REQUISITION, 'published'),
      requisitionRow(SUPERSEDED_REQUISITION, 'superseded'),
      requisitionRow(WITHDRAWN_REQUISITION, 'withdrawn'),
    ],
    applications: [] as Row[],
    versions: [] as Row[],
    intents: [] as Row[],
  };
  const touched: string[] = [];
  const matches = (row: Row, where: Where = {}) =>
    Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (value !== null && typeof value === 'object') {
        if ('in' in value)
          return (value as { in: unknown[] }).in.includes(row[key]);
        if ('not' in value) return row[key] !== (value as { not: unknown }).not;
      }
      return row[key] === value;
    });
  const unique = () =>
    Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });

  const known: Record<string, unknown> = {
    recruitment_requisitions: {
      findFirst: async ({ where }: { where: Where }) =>
        state.requisitions.find((row) => matches(row, where)) ?? null,
    },
    recruitment_applications: {
      findFirst: async ({ where }: { where: Where }) =>
        state.applications.find((row) => matches(row, where)) ?? null,
      count: async ({ where }: { where: Where }) =>
        state.applications.filter((row) => matches(row, where)).length,
      create: async ({ data }: { data: Row }) => {
        const row: Row = {
          id: randomUUID(),
          status: 'submitted',
          version: 1,
          duplicate_review_flag: false,
          contact_hash: null,
          submitted_at: new Date('2026-11-10T16:00:00Z'),
          withdrawn_at: null,
          ...data,
        };
        state.applications.push(row);
        return row;
      },
      updateMany: async ({ where, data }: { where: Where; data: Row }) => {
        const hits = state.applications.filter((row) => matches(row, where));
        for (const hit of hits) Object.assign(hit, data);
        return { count: hits.length };
      },
    },
    recruitment_application_versions: {
      create: async ({ data }: { data: Row }) => {
        const row = { id: randomUUID(), ...data };
        state.versions.push(row);
        return row;
      },
    },
    recruitment_application_intents: {
      findFirst: async ({ where }: { where: Where }) =>
        state.intents.find((row) => matches(row, where)) ?? null,
      create: async ({ data }: { data: Row }) => {
        if (
          state.intents.some(
            (row) =>
              row.tenant_id === data.tenant_id &&
              row.intent_id === data.intent_id,
          )
        ) {
          throw unique();
        }
        state.intents.push({ id: randomUUID(), ...data });
        return data;
      },
    },
  };
  const tables: Record<string, unknown> = new Proxy(known, {
    get(target, prop) {
      if (typeof prop !== 'string') return undefined;
      if (prop === '$transaction') {
        return async (cb: (tx: unknown) => Promise<unknown>) => {
          const snapshot = structuredClone(state);
          try {
            return await cb(tables);
          } catch (error) {
            state = snapshot;
            throw error;
          }
        };
      }
      if (prop in target) return target[prop];
      if (prop === 'then' || prop === 'constructor') return undefined;
      touched.push(prop);
      throw new Error(`application path touched a foreign table: ${prop}`);
    },
  });
  return {
    tables,
    touched,
    applications: () => state.applications,
    versions: () => state.versions,
    intents: () => state.intents,
  };
}

function setup(actorOverrides: Partial<RequisitionActor> = {}) {
  const store = createStore();
  const prisma: PrismaService = Object.create(PrismaService.prototype);
  for (const prop of [
    '$transaction',
    'recruitment_requisitions',
    'recruitment_applications',
    'recruitment_application_versions',
    'recruitment_application_intents',
  ]) {
    Object.defineProperty(prisma, prop, { get: () => store.tables[prop] });
  }
  const audit = { logAwait: jest.fn(async () => undefined) };
  const auditService: AuditService = Object.assign(
    Object.create(AuditService.prototype),
    audit,
  );
  const files = new FakeFileContract();
  const actor: RequisitionActor = {
    tenantId: TENANT,
    userId: ACTOR,
    scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
    ...actorOverrides,
  };
  return {
    submit: new RecruitmentApplicationsService(prisma, auditService, files),
    versions: new RecruitmentApplicationVersionsService(
      prisma,
      auditService,
      files,
    ),
    store,
    audit,
    files,
    actor,
  };
}

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainException) return error.code;
    throw error;
  }
  throw new Error('expected a refusal');
}

describe('US-32.2 application primitives (BP-RECRUITMENT-DATA-MINIMIZATION)', () => {
  it('primitive: BP-RECRUITMENT-DATA-MINIMIZATION-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo', async () => {
    const { submit, store, audit, actor } = setup();

    // Protected, proxy and unknown fields are each rejected before any write.
    for (const extra of [
      { religion: 'x' },
      { photo: 'data:image/png;base64,AAAA' },
      { date_of_birth: '1990-01-01' },
      { health_status: 'n/a' },
      { marital_status: 'single' },
      { postcode: '00100' },
      { social_media_handle: '@x' },
      { favourite_colour: 'blue' },
      { ' Religion ': 'x' },
    ]) {
      const code = await codeOf(
        submit.submit(
          actor,
          REQUISITION,
          submission({ fields: { ...MINIMUM_FIELDS, ...extra } }),
        ),
      );
      expect(code).toBe(ErrorCode.RECRUITMENT_APPLICATION_FIELD_NOT_PERMITTED);
    }
    expect(store.applications()).toHaveLength(0);
    expect(store.intents()).toHaveLength(0);
    expect(audit.logAwait).not.toHaveBeenCalled();

    // Only allowlisted fields are ever stored.
    await submit.submit(actor, REQUISITION, submission());
    const stored = store.applications()[0].fields as Row;
    for (const key of Object.keys(stored)) {
      expect(APPLICATION_FIELD_ALLOWLIST).toContain(key);
    }

    // A file reference must be authorized AND usable; anything else refuses.
    const { submit: withFiles, files, store: fileStore, actor: a } = setup();
    files.states.set('file-quarantined', {
      authorized: true,
      status: 'quarantined',
    });
    files.states.set('file-unauthorized', {
      authorized: false,
      status: 'usable',
    });
    files.states.set('file-ok', { authorized: true, status: 'usable' });
    for (const ref of [
      'file-quarantined',
      'file-unauthorized',
      'file-missing',
    ]) {
      expect(
        await codeOf(
          withFiles.submit(
            a,
            REQUISITION,
            submission({
              intent_id: FILE_INTENT,
              fields: { ...MINIMUM_FIELDS, cv_file_ref: ref },
            }),
          ),
        ),
      ).toBe(ErrorCode.RECRUITMENT_APPLICATION_FILE_NOT_USABLE);
    }
    expect(fileStore.applications()).toHaveLength(0);
    const accepted = await withFiles.submit(
      a,
      REQUISITION,
      submission({
        intent_id: FILE_INTENT,
        fields: { ...MINIMUM_FIELDS, cv_file_ref: 'file-ok' },
      }),
    );
    expect((accepted.fields as Row).cv_file_ref).toBe('file-ok');
    expect(store.touched).toEqual([]);
    expect(fileStore.touched).toEqual([]);
  });

  it('primitive: BP-RECRUITMENT-DATA-MINIMIZATION-AC-002: A prospective applicant can submit the accessible minimum application for the exact published', async () => {
    const { submit, versions, store, audit, actor } = setup();

    // The minimum application binds to the exact published requisition revision.
    const first = await submit.submit(actor, REQUISITION, submission());
    expect(first).toMatchObject({
      requisition_id: REQUISITION,
      requisition_revision: 3,
      version: 1,
      status: 'submitted',
      duplicate_review_flag: false,
    });
    expect(store.applications()[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
    });

    // A lost-response replay returns one durable identity and writes nothing.
    const replay = await submit.submit(actor, REQUISITION, submission());
    expect(replay.id).toBe(first.id);
    expect(store.applications()).toHaveLength(1);
    expect(store.intents()).toHaveLength(1);
    expect(audit.logAwait).toHaveBeenCalledTimes(1);

    // The same intent reused for a different application is a typed mismatch.
    expect(
      await codeOf(
        submit.submit(
          actor,
          REQUISITION,
          submission({
            fields: { ...MINIMUM_FIELDS, availability: 'Next term' },
          }),
        ),
      ),
    ).toBe(ErrorCode.RECRUITMENT_APPLICATION_REPLAY_MISMATCH);

    // Same contact, different intent: a separate application flagged for human
    // duplicate review, never merged.
    const second = await submit.submit(
      actor,
      REQUISITION,
      submission({ intent_id: SECOND_INTENT }),
    );
    expect(second.id).not.toBe(first.id);
    expect(second.duplicate_review_flag).toBe(true);
    expect(store.applications()).toHaveLength(2);
    expect(store.applications()[0].fields).toEqual(MINIMUM_FIELDS);

    // A superseded (stale) or withdrawn requisition refuses with a typed code.
    for (const id of [SUPERSEDED_REQUISITION, WITHDRAWN_REQUISITION]) {
      expect(
        await codeOf(
          submit.submit(actor, id, submission({ intent_id: randomUUID() })),
        ),
      ).toBe(ErrorCode.RECRUITMENT_REQUISITION_NOT_PUBLISHED);
    }
    // Another school's requisition is not disclosed.
    const outsider = setup({
      scope: { tenantWide: false, organizationIds: [SCHOOL_B] },
    });
    expect(
      await codeOf(
        outsider.submit.submit(outsider.actor, REQUISITION, submission()),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);

    // A correction appends a version over the exact version seen; the original
    // is retained in the history.
    const corrected = await versions.correct(actor, first.id, {
      intent_id: CORRECT_INTENT,
      expected_version: 1,
      fields: { ...MINIMUM_FIELDS, availability: 'From January' },
    });
    expect(corrected.version).toBe(2);
    expect(corrected.status).toBe('corrected');
    expect(store.versions()).toHaveLength(1);
    expect(store.versions()[0]).toMatchObject({
      application_id: first.id,
      version: 1,
      fields: MINIMUM_FIELDS,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
    });
    // A stale expected version refuses without a write.
    expect(
      await codeOf(
        versions.correct(actor, first.id, {
          intent_id: randomUUID(),
          expected_version: 1,
          fields: { ...MINIMUM_FIELDS },
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_APPLICATION_VERSION_CONFLICT);
    expect(store.versions()).toHaveLength(1);

    // Withdrawal stops processing and deletes nothing; a later correction refuses.
    const withdrawn = await versions.withdraw(actor, first.id, {
      intent_id: WITHDRAW_INTENT,
    });
    expect(withdrawn.status).toBe('withdrawn');
    expect(withdrawn.withdrawn_at).not.toBeNull();
    expect(store.applications()).toHaveLength(2);
    expect(store.versions()).toHaveLength(1);
    expect(
      await codeOf(
        versions.correct(actor, first.id, {
          intent_id: randomUUID(),
          expected_version: 2,
          fields: { ...MINIMUM_FIELDS },
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_APPLICATION_WITHDRAWN);

    // Submission creates no account, offer, employee, payee, role or message:
    // the declared side effects are zero and no foreign table was ever touched.
    expect(SUBMISSION_SIDE_EFFECTS).toEqual({
      learnerAdmissions: 0,
      accounts: 0,
      employees: 0,
      offers: 0,
      payees: 0,
      roleGrants: 0,
      messages: 0,
    });
    expect(store.touched).toEqual([]);
    expect(
      new Set(
        audit.logAwait.mock.calls.map(
          (call: unknown[]) =>
            (call[0] as { resourceType: string }).resourceType,
        ),
      ),
    ).toEqual(new Set(['recruitment_application']));
  });
});
