jest.mock('../auth/bff-session-authenticator', () => ({
  bffSessionIdOf: (principal: { sessionId?: unknown } | undefined) =>
    typeof principal?.sessionId === 'string' ? principal.sessionId : null,
}));
import { HttpException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { PrismaService } from '../prisma/prisma.service';
import {
  isPlainObject,
  sha256Digest,
} from './release-authority-canonical.helper';
import { ReleaseAuthorityControlController } from './release-authority-control.controller';
import { ReleaseAuthorityControlService } from './release-authority-control.service';
import {
  admissionIdempotencyKey,
  type AdmissionOutcome,
} from './release-authority-admission-write.helper';
import { runAdmission } from './release-authority-admission-run.helper';
import { admissionFindingTokens } from './release-authority-admission-refusal.helper';
import { admissionFailureToken } from './release-authority-admission-failure.helper';
import type { AdmissionContext } from './manifest-admission.helper';
import { deploymentTargetKey } from './release-authority.types';
import {
  testPolicy,
  testSigner,
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
} from './testing/release-authority.fixtures';

/**
 * INV-SEC-263. Found by the uncounted from-zero runbook trial of batch 78: the
 * operator's operation-bound step-up succeeded, then artifact admission of the
 * manifest the boot installation had already admitted answered 503
 * RELEASE_AUTHORITY_UNAVAILABLE with no log line. The store had refused with
 * ALREADY_ADMITTED_OR_SEQUENCE_TAKEN; the transport turned that into 503.
 */
const signer = testSigner('disposable-inv-sec-263');
const context: AdmissionContext = {
  policy: testPolicy([
    { signer, roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER'] },
  ]),
  policy_digest: sha256Digest('policy'),
  target: TEST_TARGET,
  catalogue_digest: TEST_CATALOGUE_DIGEST,
  catalogue_ids: TEST_CATALOGUE_IDS,
  now: new Date('2026-06-01T00:00:00Z'),
};
const targetKey = deploymentTargetKey(TEST_TARGET);
const document = JSON.stringify({
  body: { schema: 'artifact' },
  signatures: [],
});
const intent = {
  intent_id: 'intent-1',
  request_id: 'request-1',
  actor_ref: 'owner',
};

function controllerOver(
  admitted: AdmissionOutcome,
  action: 'ADMIT' | 'ADMIT_ARTIFACT' = 'ADMIT_ARTIFACT',
) {
  const digest = sha256Digest(document);
  const bound = admissionIdempotencyKey(action, targetKey, digest, intent);
  const admissions = {
    admitArtifact: jest.fn(async () => admitted),
    admitProfile: jest.fn(async () => admitted),
  };
  const service = new ReleaseAuthorityControlService(
    admissions,
    { transition: jest.fn(), lookupIntent: jest.fn() },
    {
      session: async () => ({
        principal: 'owner',
        owner: true,
        platform_operator: true,
        mfa_stepped_up: true,
        channel: 'OPERATOR' as const,
        csrf_verified: false,
        rate_limit_allowed: true,
        evidence_digest: digest,
        idempotency_key: bound,
      }),
      context: async () => context,
      consume: async () => true,
    },
    { revokeKey: jest.fn(), changeCohort: jest.fn() },
  );
  return new ReleaseAuthorityControlController(service);
}

const operatorRequest = (): AuthenticatedRequest => ({
  user: { sub: 'owner', sessionId: 'session-1' },
});

async function answerOf(action: () => Promise<unknown>) {
  try {
    return { status: 201, body: await action() };
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    const body: unknown = error.getResponse();
    const code =
      isPlainObject(body) && typeof body.code === 'string'
        ? body.code
        : 'NO_CODE';
    return { status: error.getStatus(), code };
  }
}

describe('INV-SEC-263 admission refusals are typed refusals, never the unavailable 503', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  it('an already-admitted artifact is the typed 403 refusal with its finding on the log', async () => {
    const controller = controllerOver({
      outcome: 'REFUSED',
      findings: ['ALREADY_ADMITTED_OR_SEQUENCE_TAKEN'],
    });
    await expect(
      answerOf(() =>
        controller.admitArtifact(operatorRequest(), { ...intent, document }),
      ),
    ).resolves.toEqual({
      status: 403,
      code: 'RELEASE_AUTHORITY_ADMISSION_REFUSED',
    });
    expect(warn).toHaveBeenCalledWith(
      'release_authority_admission_refused findings=ALREADY_ADMITTED_OR_SEQUENCE_TAKEN',
    );
  });

  it('a verification refusal on profile admission is the same typed refusal', async () => {
    const controller = controllerOver(
      {
        outcome: 'REFUSED',
        findings: ['SIGNATURE_INVALID', 'TARGET_MISMATCH'],
      },
      'ADMIT',
    );
    await expect(
      answerOf(() =>
        controller.admitProfile(operatorRequest(), { ...intent, document }),
      ),
    ).resolves.toEqual({
      status: 403,
      code: 'RELEASE_AUTHORITY_ADMISSION_REFUSED',
    });
    expect(warn).toHaveBeenCalledWith(
      'release_authority_admission_refused findings=SIGNATURE_INVALID,TARGET_MISMATCH',
    );
  });

  it('an unspent bound step-up stays the registered session refusal', async () => {
    const controller = controllerOver({
      outcome: 'REFUSED',
      findings: ['OPERATOR_SESSION_REQUIRED'],
    });
    await expect(
      answerOf(() =>
        controller.admitArtifact(operatorRequest(), { ...intent, document }),
      ),
    ).resolves.toEqual({
      status: 403,
      code: 'RELEASE_AUTHORITY_OPERATOR_SESSION_REQUIRED',
    });
  });

  it('a genuinely unavailable store is still the 503', async () => {
    const controller = controllerOver({ outcome: 'UNAVAILABLE' });
    await expect(
      answerOf(() =>
        controller.admitArtifact(operatorRequest(), { ...intent, document }),
      ),
    ).resolves.toEqual({ status: 503, code: 'RELEASE_AUTHORITY_UNAVAILABLE' });
  });

  it('an admitted outcome passes through unchanged', async () => {
    const admitted = {
      outcome: 'ADMITTED' as const,
      manifest_digest: sha256Digest('m'),
      receipt_digest: sha256Digest('r'),
    };
    await expect(
      controllerOver(admitted).admitArtifact(operatorRequest(), {
        ...intent,
        document,
      }),
    ).resolves.toEqual(admitted);
  });

  it('finding tokens are closed: no operation name, raw value or empty list', () => {
    expect(
      admissionFindingTokens([
        'DEPENDENCIES_INVALID:control-plane:release-authority.admit-artifact',
        'members[0] digest 6c05b7a5',
        'MEMBERS_INVALID',
        'MEMBERS_INVALID',
        42,
      ]),
    ).toBe('DEPENDENCIES_INVALID,MEMBERS_INVALID,OTHER');
    expect(admissionFindingTokens([])).toBe('NONE');
  });

  it('a non-unique Prisma failure inside the admission transaction logs its code', async () => {
    const failure = new Prisma.PrismaClientKnownRequestError(
      'Transaction already closed: 6c05b7a5',
      {
        code: 'P2028',
        clientVersion: 'test',
      },
    );
    const prisma = Object.assign(new PrismaService(), {
      $transaction: jest.fn(async () => {
        throw failure;
      }),
    });
    await expect(
      runAdmission(
        prisma,
        context,
        document,
        intent,
        'ADMIT_ARTIFACT',
        jest.fn(),
      ),
    ).resolves.toEqual({ outcome: 'UNAVAILABLE' });
    expect(warn).toHaveBeenCalledWith(
      'release_authority_admission_unavailable error=P2028',
    );
  });

  it('an application exception logs only its class name, never its message', () => {
    expect(
      admissionFailureToken(new TypeError('cannot read 6c05b7a5 of undefined')),
    ).toBe('TypeError');
    expect(admissionFailureToken('raw string')).toBe('string');
    expect(admissionFailureToken({ code: 'not-a-prisma-code' })).toBe('object');
  });
});
