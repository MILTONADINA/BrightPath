import { randomUUID } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { RecruitmentApplicationReviewService } from './recruitment-application-review.service';
import { RecruitmentApplicationVersionsService } from './recruitment-application-versions.service';
import { applicationEvidenceDigest } from './recruitment-decision-model.helper';
import {
  RecruitmentFileContract,
  UnverifiedRecruitmentFileContract,
} from './recruitment-file-contract';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

// The live grant read under the school lock and the evidence row are proved
// through the routes (recruitment-write-authority and whole-way specs).
jest.mock('./recruitment-live-grant.helper', () => ({
  ...jest.requireActual<object>('./recruitment-live-grant.helper'),
  assertRecruitmentGrantNow: jest.fn(() => Promise.resolve()),
  recruitmentGrantHeldNow: jest.fn(() => Promise.resolve(true)),
}));

// Spec: features/feature-32-recruitment.md FR-011 (versioned application,
// field minimisation), FR-013 (file references authorized and USABLE; a
// correction appends a version; withdrawal), FR-015 (completeness is factual
// only). The in-memory store implements only the recruitment tables, so a stray
// write to another table fails loudly.

const TENANT = 'tenant-1';
const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '0b000000-0000-4000-8000-00000000000b';
const ACTOR = '5c000000-0000-4000-8000-00000000000c';
const REQUISITION = '3e000000-0000-4000-8000-000000000003';
const APPLICATION = '6a000000-0000-4000-8000-000000000006';
const CORRECT_INTENT = 'b0000000-0000-4000-8000-000000000001';
const OTHER_INTENT = 'b0000000-0000-4000-8000-000000000002';
const WITHDRAW_INTENT = 'b0000000-0000-4000-8000-000000000003';

type Row = Record<string, unknown>;

const FIELDS = {
  full_name: 'Applicant One',
  contact_email: 'applicant.one@example.test',
  qualifications: 'Diploma in Education',
};

function application(overrides: Row = {}): Row {
  return {
    id: APPLICATION,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    requisition_id: REQUISITION,
    requisition_revision: 3,
    version: 1,
    fields: { ...FIELDS },
    contact_hash: null,
    duplicate_review_flag: false,
    status: 'submitted',
    submitted_by_user_id: ACTOR,
    submitted_at: new Date('2026-11-10T16:00:00Z'),
    withdrawn_at: null,
    ...overrides,
  };
}

function createStore(seed: { applications?: Row[]; policies?: Row[] } = {}) {
  let state = {
    applications: seed.applications ?? [application()],
    versions: [] as Row[],
    intents: [] as Row[],
    policies: seed.policies ?? [],
    requisitions: [
      {
        id: REQUISITION,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        revision: 3,
      },
    ] as Row[],
  };
  const matches = (row: Row, where: Row = {}): boolean =>
    Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (value !== null && typeof value === 'object') {
        const op = value as { in?: unknown[]; not?: unknown };
        if (op.in) return op.in.includes(row[key]);
        if ('not' in op) return row[key] !== op.not;
      }
      return row[key] === value;
    });
  const unique = () =>
    Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
  const tables = {
    recruitment_applications: {
      findFirst: async ({ where }: { where: Row }) =>
        state.applications.find((row) => matches(row, where)) ?? null,
      updateMany: async ({ where, data }: { where: Row; data: Row }) => {
        const found = state.applications.filter((row) => matches(row, where));
        found.forEach((row) => Object.assign(row, data));
        return { count: found.length };
      },
    },
    recruitment_application_versions: {
      create: async ({ data }: { data: Row }) => {
        if (
          state.versions.some(
            (row) =>
              row.application_id === data.application_id &&
              row.version === data.version,
          )
        ) {
          throw unique();
        }
        const row = { id: randomUUID(), ...data };
        state.versions.push(row);
        return row;
      },
    },
    recruitment_application_intents: {
      findFirst: async ({ where }: { where: Row }) =>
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
        state.intents.push(data);
        return data;
      },
    },
    recruitment_policy_versions: {
      findFirst: async ({ where }: { where: Row }) =>
        state.policies
          .filter((row) => matches(row, where))
          .sort((a, b) => Number(b.version_no) - Number(a.version_no))[0] ??
        null,
    },
    recruitment_requisitions: {
      findFirst: async ({ where }: { where: Row }) =>
        state.requisitions.find((row) => matches(row, where)) ?? null,
    },
    recruitment_checks: {
      findMany: async () => [] as Row[],
    },
    $transaction: async (cb: (tx: unknown) => Promise<unknown>) => {
      const snapshot = structuredClone(state);
      try {
        return await cb(tables);
      } catch (error) {
        state = snapshot;
        throw error;
      }
    },
  };
  return {
    tables,
    applications: () => state.applications,
    versions: () => state.versions,
    intents: () => state.intents,
  };
}

const USABLE_FILES: RecruitmentFileContract = {
  usability: () => Promise.resolve({ authorized: true, status: 'usable' }),
};

function setup(
  seed: { applications?: Row[]; policies?: Row[] } = {},
  files: RecruitmentFileContract = new UnverifiedRecruitmentFileContract(),
) {
  const store = createStore(seed);
  const prisma: PrismaService = Object.assign(
    Object.create(PrismaService.prototype),
    store.tables,
  );
  const audit = { logAwait: jest.fn(async () => undefined) };
  const auditService: AuditService = Object.assign(
    Object.create(AuditService.prototype),
    audit,
  );
  const actor: RequisitionActor = {
    tenantId: TENANT,
    userId: ACTOR,
    scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
  };
  return {
    store,
    audit,
    actor,
    versions: new RecruitmentApplicationVersionsService(
      prisma,
      auditService,
      files,
    ),
    review: new RecruitmentApplicationReviewService(prisma),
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

const CORRECTION = {
  intent_id: CORRECT_INTENT,
  expected_version: 1,
  fields: { ...FIELDS, availability: 'From January' },
};

describe('BPA-RECRUITMENT application versions and review (features/feature-32-recruitment.md)', () => {
  describe('FR-013: correction appends a version and retains the original', () => {
    it('FR-013: a correction moves the application to version 2 and keeps version 1 in the append-only history', async () => {
      const { versions, store, audit, actor } = setup();

      const corrected = await versions.correct(actor, APPLICATION, CORRECTION);

      expect(corrected).toMatchObject({ version: 2, status: 'corrected' });
      expect(store.versions()).toHaveLength(1);
      expect(store.versions()[0]).toMatchObject({
        version: 1,
        fields: FIELDS,
        superseded_by_user_id: ACTOR,
      });
      expect(audit.logAwait).toHaveBeenCalledTimes(1);
    });

    it('FR-013: replaying the same intent returns the same version with no second history row or audit row', async () => {
      const { versions, store, audit, actor } = setup();
      await versions.correct(actor, APPLICATION, CORRECTION);

      const replay = await versions.correct(actor, APPLICATION, CORRECTION);

      expect(replay.version).toBe(2);
      expect(store.versions()).toHaveLength(1);
      expect(audit.logAwait).toHaveBeenCalledTimes(1);
    });

    it('FR-013: an intent reused for different fields conflicts and writes nothing', async () => {
      const { versions, store, actor } = setup();
      await versions.correct(actor, APPLICATION, CORRECTION);

      const code = await codeOf(
        versions.correct(actor, APPLICATION, {
          ...CORRECTION,
          fields: { ...FIELDS, full_name: 'Someone Else' },
        }),
      );

      expect(code).toBe(ErrorCode.RECRUITMENT_INTENT_CONFLICT);
      expect(store.versions()).toHaveLength(1);
    });

    it('FR-013: a correction over a version that is no longer current is refused without overwriting', async () => {
      const { versions, store, actor } = setup({
        applications: [application({ version: 2, status: 'corrected' })],
      });

      const code = await codeOf(
        versions.correct(actor, APPLICATION, {
          ...CORRECTION,
          intent_id: OTHER_INTENT,
        }),
      );

      expect(code).toBe(ErrorCode.RECRUITMENT_APPLICATION_VERSION_CONFLICT);
      expect(store.versions()).toHaveLength(0);
      expect(store.applications()[0].version).toBe(2);
    });

    it('FR-013: a file reference is refused unless the file contract reports it authorized and usable', async () => {
      const refused = setup();
      const code = await codeOf(
        refused.versions.correct(refused.actor, APPLICATION, {
          ...CORRECTION,
          fields: { ...FIELDS, cv_file_ref: 'file-1' },
        }),
      );
      expect(code).toBe(ErrorCode.RECRUITMENT_APPLICATION_FILE_NOT_USABLE);
      expect(refused.store.versions()).toHaveLength(0);

      const accepted = setup({}, USABLE_FILES);
      const corrected = await accepted.versions.correct(
        accepted.actor,
        APPLICATION,
        { ...CORRECTION, fields: { ...FIELDS, cv_file_ref: 'file-1' } },
      );
      expect(corrected.version).toBe(2);
    });

    it('FR-011: a protected-trait field in a correction is refused before any write', async () => {
      const { versions, store, audit, actor } = setup();

      const code = await codeOf(
        versions.correct(actor, APPLICATION, {
          ...CORRECTION,
          fields: { ...FIELDS, religion: 'redacted' },
        }),
      );

      expect(code).toBe(ErrorCode.RECRUITMENT_APPLICATION_FIELD_NOT_PERMITTED);
      expect(store.versions()).toHaveLength(0);
      expect(store.intents()).toHaveLength(0);
      expect(audit.logAwait).not.toHaveBeenCalled();
    });

    it('FR-013: an application of another school is not found and nothing is written', async () => {
      const { versions, store, actor } = setup({
        applications: [application({ organization_id: SCHOOL_B })],
      });

      const code = await codeOf(
        versions.correct(actor, APPLICATION, CORRECTION),
      );

      expect(code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
      expect(store.versions()).toHaveLength(0);
    });
  });

  describe('FR-013: withdrawal stops processing and deletes nothing', () => {
    it('FR-013: withdrawal dates the application, keeps its fields and is replay-safe', async () => {
      const { versions, store, audit, actor } = setup();

      const withdrawn = await versions.withdraw(actor, APPLICATION, {
        intent_id: WITHDRAW_INTENT,
      });
      const replay = await versions.withdraw(actor, APPLICATION, {
        intent_id: WITHDRAW_INTENT,
      });

      expect(withdrawn.status).toBe('withdrawn');
      expect(withdrawn.withdrawn_at).not.toBeNull();
      expect(replay.withdrawn_at).toBe(withdrawn.withdrawn_at);
      expect(store.applications()[0].fields).toEqual(FIELDS);
      expect(audit.logAwait).toHaveBeenCalledTimes(1);
    });

    it('FR-013: a withdrawn application cannot be corrected or withdrawn again', async () => {
      const { versions, actor } = setup({
        applications: [
          application({ status: 'withdrawn', withdrawn_at: new Date() }),
        ],
      });

      expect(
        await codeOf(versions.correct(actor, APPLICATION, CORRECTION)),
      ).toBe(ErrorCode.RECRUITMENT_APPLICATION_WITHDRAWN);
      expect(
        await codeOf(
          versions.withdraw(actor, APPLICATION, { intent_id: WITHDRAW_INTENT }),
        ),
      ).toBe(ErrorCode.RECRUITMENT_APPLICATION_WITHDRAWN);
    });
  });

  describe('FR-011: the reviewer packet shows permitted fields only', () => {
    it('FR-011: a stored protected or unknown key never reaches the packet, and the digest covers only what the reviewer saw', async () => {
      const stray = { ...FIELDS, religion: 'redacted', unexpected: 'x' };
      const { review, actor } = setup({
        applications: [application({ fields: stray })],
      });

      const packet = await review.packet(actor, APPLICATION);

      expect(packet.fields).toEqual(FIELDS);
      expect(JSON.stringify(packet)).not.toContain('redacted');
      expect(packet.criteria_revision).toBe(3);
      expect(packet.evidence_digest).toBe(
        applicationEvidenceDigest({ version: 1, fields: FIELDS }),
      );
    });
  });

  describe('FR-015: completeness is factual and never decides', () => {
    const POLICY = {
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      version_no: 2,
      status: 'published',
      required_application_fields: ['full_name', 'contact_phone'],
    };

    it('FR-015: reports the missing declared fields and returns no score, rank, recommendation or decision', async () => {
      const { review, store, audit, actor } = setup({ policies: [POLICY] });

      const result = await review.completeness(actor, APPLICATION);

      expect(result).toEqual({
        application_id: APPLICATION,
        version: 1,
        policy_version_no: 2,
        required_fields: ['full_name', 'contact_phone'],
        missing: ['contact_phone'],
        complete: false,
      });
      expect(Object.keys(result).join(' ')).not.toMatch(
        /rank|score|recommend|decision|fit/,
      );
      expect(store.applications()[0].status).toBe('submitted');
      expect(audit.logAwait).not.toHaveBeenCalled();
    });

    it('FR-015: refuses while no policy is published; a draft policy supplies no requirement', async () => {
      const { review, actor } = setup({
        policies: [{ ...POLICY, status: 'draft' }],
      });

      const code = await codeOf(review.completeness(actor, APPLICATION));

      expect(code).toBe(ErrorCode.RECRUITMENT_POLICY_NOT_CONFIGURED);
    });
  });
});

describe('BP-RECRUITMENT-DATA-MINIMIZATION-001 and BP-RECRUITMENT-HUMAN-DECISION-001 proof rows (features/feature-32-recruitment.md)', () => {
  it('BP-RECRUITMENT-DATA-MINIMIZATION-001 FR-013: a file reference needs a usable authorization, a correction appends a version retaining the original, and withdrawal keeps the data', async () => {
    const denied = setup();
    const withFile = {
      ...CORRECTION,
      fields: { ...FIELDS, cv_file_ref: 'file-9' },
    };
    expect(
      await codeOf(
        denied.versions.correct(denied.actor, APPLICATION, withFile),
      ),
    ).toBe(ErrorCode.RECRUITMENT_APPLICATION_FILE_NOT_USABLE);
    expect(denied.store.versions()).toHaveLength(0);
    expect(denied.store.applications()[0].version).toBe(1);

    const ok = setup({}, USABLE_FILES);
    const corrected = await ok.versions.correct(
      ok.actor,
      APPLICATION,
      withFile,
    );
    expect(corrected.version).toBe(2);
    expect(ok.store.versions()).toHaveLength(1);
    expect(ok.store.versions()[0]).toMatchObject({
      version: 1,
      fields: FIELDS,
    });
    expect(ok.store.applications()[0].fields).toEqual(withFile.fields);

    const withdrawn = await ok.versions.withdraw(ok.actor, APPLICATION, {
      intent_id: WITHDRAW_INTENT,
    });
    expect(withdrawn.status).toBe('withdrawn');
    expect(ok.store.applications()[0].fields).toEqual(withFile.fields);
    expect(ok.store.versions()).toHaveLength(1);
  });

  it('BP-RECRUITMENT-DATA-MINIMIZATION-001 FR-011: the reviewer packet drops protected and unknown stored keys and the evidence digest covers only the permitted fields', async () => {
    const stray = { ...FIELDS, ethnicity: 'redacted', hobby: 'x' };
    const { review, actor } = setup({
      applications: [application({ fields: stray })],
    });
    const packet = await review.packet(actor, APPLICATION);
    expect(Object.keys(packet.fields).sort()).toEqual(
      Object.keys(FIELDS).sort(),
    );
    expect(packet.evidence_digest).toBe(
      applicationEvidenceDigest({ version: 1, fields: FIELDS }),
    );
    expect(JSON.stringify(packet)).not.toMatch(/redacted|hobby/);
  });

  it('BP-RECRUITMENT-HUMAN-DECISION-001 FR-015: screening reports only factual missing fields and commits no decision, rank or recommendation', async () => {
    const policy = {
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      version_no: 4,
      status: 'published',
      required_application_fields: [
        'full_name',
        'contact_phone',
        'availability',
      ],
    };
    const { review, store, audit, actor } = setup({ policies: [policy] });

    const result = await review.completeness(actor, APPLICATION);

    expect(result.missing).toEqual(['contact_phone', 'availability']);
    expect(result.complete).toBe(false);
    expect(Object.keys(result).sort()).toEqual([
      'application_id',
      'complete',
      'missing',
      'policy_version_no',
      'required_fields',
      'version',
    ]);
    expect(store.applications()[0].status).toBe('submitted');
    expect(audit.logAwait).not.toHaveBeenCalled();

    const full = setup({
      applications: [
        application({
          fields: { ...FIELDS, contact_phone: '+254', availability: 'now' },
        }),
      ],
      policies: [policy],
    });
    const done = await full.review.completeness(full.actor, APPLICATION);
    expect(done.complete).toBe(true);
    expect(done.missing).toEqual([]);
    expect(full.store.applications()[0].status).toBe('submitted');
  });
});
