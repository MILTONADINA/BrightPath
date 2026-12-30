import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  OFFLINE_QUIZ_PROOF_KINDS,
  type LmsOfflineProfile,
} from '../common/graph-lms-offline-experience-policy-helper';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { LmsOfflineCapabilityService } from './lms-offline-capability.service';
import { recordedProofs } from './governed-records/lms-governed-records.spec-helper';
import {
  LmsOfflineQuizService,
  noOfflineQuizSource,
  type LmsOfflineQuizSource,
} from './lms-offline-quiz.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const QUIZ = '88888888-8888-4888-8888-888888888888';
const actor = { tenantId: TENANT, actorId: ACTOR };

const proved: LmsOfflineProfile = {
  ...FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  id: 'TEST_PROFILE',
  offlineQuizProofKinds: [...OFFLINE_QUIZ_PROOF_KINDS],
};

function harness(opts: {
  profile?: LmsOfflineProfile;
  proofs?: string[];
  source?: LmsOfflineQuizSource;
  granted?: boolean;
  inForce?: string[];
}) {
  const prisma = {
    lms_governed_records: recordedProofs(opts.inForce ?? opts.proofs ?? []),
    lms_offline_quiz_proofs: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          (opts.proofs ?? []).map((proof_kind) => ({ proof_kind })),
        ),
    },
  };
  const audit = { log: jest.fn() };
  const capability = { has: jest.fn().mockResolvedValue(opts.granted ?? true) };
  const source: LmsOfflineQuizSource = opts.source ?? {
    learnerProjection: noOfflineQuizSource.learnerProjection,
  };
  const spy = jest.spyOn(source, 'learnerProjection');
  const service = new LmsOfflineQuizService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    capability as unknown as LmsOfflineCapabilityService,
    opts.profile ?? FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
    source,
  );
  return { service, prisma, spy };
}

async function refusal(
  p: Promise<unknown>,
): Promise<{ code: string; details: unknown }> {
  try {
    await p;
  } catch (err) {
    if (err instanceof DomainException)
      return { code: err.code, details: err.details };
    throw err;
  }
  return { code: 'resolved', details: null };
}

describe('BPB-LMS-OFFLINE-EXPERIENCE D3 server primitives', () => {
  it('BP-BLUEPRINT-0675-AC-001: Attempt an offline quiz download before leakage and timing proofs exist', async () => {
    const none = harness({});
    const out = await refusal(none.service.offlinePackage(actor, QUIZ, SCHOOL));
    expect(out).toEqual({
      code: ErrorCode.LMS_OFFLINE_QUIZ_UNAVAILABLE,
      details: {
        recovery: 'continue_online_when_connected',
        reason: 'proofs_missing',
      },
    });
    // The quiz itself is never read before the proof gate passes.
    expect(none.spy).not.toHaveBeenCalled();
    expect(none.prisma.lms_offline_quiz_proofs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          profile_id: 'FIRST_SCHOOL_PORTAL_V1',
        },
        take: 100,
      }),
    );

    // With proofs present, a package carrying an answer key is contained.
    const leaky: LmsOfflineQuizSource = {
      learnerProjection: () =>
        Promise.resolve({ items: [{ prompt: 'q', answer_key: 'a' }] }),
    };
    const contained = harness({
      profile: proved,
      proofs: [...OFFLINE_QUIZ_PROOF_KINDS],
      source: leaky,
    });
    expect(
      (await refusal(contained.service.offlinePackage(actor, QUIZ, SCHOOL)))
        .details,
    ).toMatchObject({
      reason: 'package_contained',
    });
    // A key-free bounded package is served only with every proof.
    const clean: LmsOfflineQuizSource = {
      learnerProjection: () =>
        Promise.resolve({ items: [{ prompt: 'q', options: ['a', 'b'] }] }),
    };
    const served = harness({
      profile: proved,
      proofs: [...OFFLINE_QUIZ_PROOF_KINDS],
      source: clean,
    });
    await expect(
      served.service.offlinePackage(actor, QUIZ, SCHOOL),
    ).resolves.toEqual({
      items: [{ prompt: 'q', options: ['a', 'b'] }],
    });
  });
});

describe('BPB-LMS-OFFLINE-EXPERIENCE rows US-69.2 and FR-002 (quiz service)', () => {
  it('US-69.2: a partial proof set keeps the quiz online-only with the connected recovery path', async () => {
    const h = harness({
      profile: proved,
      proofs: ['anti_replay', 'clock_tamper'],
    });
    expect(
      (await refusal(h.service.offlinePackage(actor, QUIZ, SCHOOL))).details,
    ).toEqual({
      recovery: 'continue_online_when_connected',
      reason: 'proofs_missing',
    });
  });

  it('FR-002.a: a stored proof counts only while the record in force says recorded', async () => {
    const source: LmsOfflineQuizSource = {
      learnerProjection: () => Promise.resolve({ items: [] }),
    };
    const h = harness({
      profile: proved,
      proofs: [...OFFLINE_QUIZ_PROOF_KINDS],
      inForce: OFFLINE_QUIZ_PROOF_KINDS.slice(1),
      source,
    });
    expect(
      (await refusal(h.service.offlinePackage(actor, QUIZ, SCHOOL))).details,
    ).toMatchObject({ reason: 'proofs_missing' });
    expect(h.spy).not.toHaveBeenCalled();
    expect(h.prisma.lms_governed_records.findFirst.mock.calls[0]).toMatchObject(
      [{ where: { tenant_id: TENANT, organization_id: SCHOOL } }],
    );
  });

  it('FR-002: without a grant the request answers not-found and reads no proof', async () => {
    const h = harness({ granted: false });
    expect(
      (await refusal(h.service.offlinePackage(actor, QUIZ, SCHOOL))).code,
    ).toBe(ErrorCode.LMS_OFFLINE_RESOURCE_NOT_FOUND);
    expect(h.prisma.lms_offline_quiz_proofs.findMany).not.toHaveBeenCalled();
  });

  it('FR-002: with proofs but no quiz source (BPB-LMS-QUIZ-MODEL) the quiz stays online-only', async () => {
    const h = harness({
      profile: proved,
      proofs: [...OFFLINE_QUIZ_PROOF_KINDS],
    });
    expect(
      (await refusal(h.service.offlinePackage(actor, QUIZ, SCHOOL))).details,
    ).toMatchObject({
      reason: 'package_unavailable',
    });
  });
});
