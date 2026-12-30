import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { generateKeyPairSync, randomUUID, sign } from 'crypto';
import { TranscriptIssuanceService } from './transcript-issuance.service';
import { TranscriptIssuanceController } from './transcript-issuance.controller';
import { TranscriptIssuerKeyService } from './transcript-issuer-key.service';
import { TranscriptDocumentService } from './transcript-document.service';
import { TranscriptVerifyService } from './transcript-verify.service';
import { IssueTranscriptDto } from './dto/transcript-issuance.dto';
import { advanceTrail, startTrail } from './transcript-issuance-state.helper';
import {
  UnconfiguredTranscriptSigner,
  type TranscriptSigner,
} from './transcript-signer.adapter';
import {
  fakePrisma,
  makeTable,
} from './transcript-issuer-key-fake.spec-helper';
import { storedArtifactBytes } from './transcript-issuance-fixture.spec-helper';
import { gradeStaffSchoolWhere } from './grades-read-authorization.helper';

// FR-026: open the activation gate so these cases exercise issuance past it;
// fr-026-activation-gate.spec.ts proves the unmocked gate refuses.
jest.mock('./transcript-activation-gate.helper', () => ({
  ...jest.requireActual('./transcript-activation-gate.helper'),
  assertTranscriptActivationEvidenced: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./grades-read-authorization.helper', () => ({
  gradeStaffSchoolWhere: jest.fn(),
}));

/**
 * FR-018 (BP-BLUEPRINT-0588-001): an official issuance follows
 * requested -> source_frozen -> generating -> verified -> issued, is built by NestJS from one
 * frozen GPA projection and one approved schema, is signed by the active issuer key and
 * verifies (FR-012) over the stored bytes before the row exists. Revoked or missing keys,
 * a preparer acting as issuer, a sibling-school or cross-tenant request, a missing source,
 * a missing schema and an unconfigured signer each write nothing. Exercised through the
 * controller and the services against the migration-equivalent tables.
 */

const TENANT = 'tenant-A';
const ISSUER = 'univ-issuer-01';
const PREPARER = 'registrar-1';
const ISSUER_USER = 'principal-1';
const STUDENT = '30000000-0000-4000-8000-000000000001';
const REQUEST = '40000000-0000-4000-8000-000000000001';
const PROJECTION = '50000000-0000-4000-8000-000000000001';
const CONTENT_ADDRESS = `sha256:${'a'.repeat(64)}`;
const FIELDS = ['learner_name', 'student_number'];
const SCHOOL = 'school-1';

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const PUBLIC_PEM = publicKey.export({ type: 'spki', format: 'pem' }) as string;

function request(overrides: Record<string, unknown> = {}) {
  return {
    id: REQUEST,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    student_id: STUDENT,
    requested_by: PREPARER,
    status: 'pending',
    processed_by: null,
    processed_at: null,
    ...overrides,
  };
}

const dto = (
  overrides: Partial<IssueTranscriptDto> = {},
): IssueTranscriptDto => ({
  intent_id: randomUUID(),
  issuer_id: ISSUER,
  requested_fields: FIELDS,
  ...overrides,
});

type SetupOpts = {
  inScope?: boolean;
  projection?: boolean;
  schema?: boolean;
  key?: 'active' | 'revoked' | 'none';
  signer?: TranscriptSigner;
  requests?: ReturnType<typeof request>[];
};

async function setup(opts: SetupOpts = {}) {
  const requests = opts.requests ?? [request()];
  const projections =
    opts.projection === false
      ? []
      : [
          {
            id: PROJECTION,
            tenant_id: TENANT,
            student_id: STUDENT,
            version_no: 1,
            content_address: CONTENT_ADDRESS,
          },
        ];
  const issuances: Record<string, unknown>[] = [];
  const db = fakePrisma({
    transcript_requests: makeTable(requests),
    gpa_projections: makeTable(projections),
    transcript_issuances: makeTable(issuances, [
      (r, d) => r.tenant_id === d.tenant_id && r.intent_id === d.intent_id,
      (r, d) =>
        r.tenant_id === d.tenant_id &&
        r.request_id === d.request_id &&
        r.issuance_no === d.issuance_no,
    ]),
    // ADR-006: the actor's school rows; the request predicate reads these.
    user_roles: makeTable([
      {
        user_id: PREPARER,
        tenant_id: TENANT,
        role: 'registrar',
        organization_id: SCHOOL,
      },
      {
        user_id: ISSUER_USER,
        tenant_id: TENANT,
        role: 'principal',
        organization_id: SCHOOL,
      },
    ]),
    student_program_enrollments: {
      findFirst: jest.fn(async () =>
        opts.inScope === false ? null : { id: 'enr-1' },
      ),
    },
  });
  const audit = { logAwait: jest.fn(async () => undefined) };
  (gradeStaffSchoolWhere as jest.Mock).mockResolvedValue({
    students: { school_id: 'school-1' },
  });
  const keys = new TranscriptIssuerKeyService(
    db.client as never,
    audit as never,
  );
  if (opts.key !== 'none') {
    await keys.register(TENANT, PREPARER, {
      intent_id: randomUUID(),
      issuer_id: ISSUER,
      public_key_pem: PUBLIC_PEM,
      custody_ref: 'transcript.issuer.v1',
    });
  }
  if (opts.key === 'revoked') {
    await keys.revoke(TENANT, ISSUER_USER, ISSUER, 1, {
      intent_id: randomUUID(),
      reason: 'key compromise suspected',
    });
  }
  const transcripts = {
    generateTranscript: jest.fn(async () => ({
      student: {
        first_name: 'Ada',
        last_name: 'Lovelace',
        admission_number: 'ADM-1',
      },
      generatedAt: new Date('2026-11-01T00:00:00Z'),
      history: [{ course: 'MATH', grade: 'A' }],
    })),
  };
  const schemas = {
    findLatestApproved: jest.fn(async () =>
      opts.schema === false
        ? null
        : {
            issuer_id: ISSUER,
            schema_version: 1,
            allowed_fields: [...FIELDS, 'issue_date'],
          },
    ),
  };
  const readiness = { assertReady: jest.fn(async () => undefined) };
  const documents = new TranscriptDocumentService(
    transcripts as never,
    schemas as never,
    audit as never,
    readiness as never,
  );
  const signer: TranscriptSigner = opts.signer ?? {
    sign: jest.fn(async (_ref: string, bytes: Buffer) =>
      sign(null, bytes, privateKey),
    ),
  };
  const service = new TranscriptIssuanceService(
    db.client as never,
    audit as never,
    keys,
    documents,
    signer,
  );
  const controller = new TranscriptIssuanceController(service);
  const req = { user: { sub: ISSUER_USER, tenant_id: TENANT } } as never;
  const verifier = new TranscriptVerifyService(db.client as never);
  return {
    db,
    controller,
    service,
    req,
    signer,
    verifier,
    issuances,
    requests,
    audit,
    schemas,
    keys,
  };
}

const TTL_ENV_NAMES = [
  'TRANSCRIPT_RETENTION_MS',
  'TRANSCRIPT_RETRIEVAL_TTL_MS',
];
const priorTtlEnv = new Map<string, string | undefined>();
beforeAll(() => {
  for (const name of TTL_ENV_NAMES) priorTtlEnv.set(name, process.env[name]);
  process.env.TRANSCRIPT_RETENTION_MS = String(14 * 24 * 60 * 60 * 1000);
  process.env.TRANSCRIPT_RETRIEVAL_TTL_MS = String(5 * 60 * 1000);
});
afterAll(() => {
  for (const [name, value] of priorTtlEnv) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe('FR-018 (BP-BLUEPRINT-0588-001) official issuance state machine and signed artifact', () => {
  it('issues through the controller: states in order, server-built digest, a signature that verifies (FR-012), a retrieval expiry', async () => {
    const { controller, req, issuances, verifier, requests } = await setup();
    const row = await controller.issue(REQUEST, dto(), req);
    expect(issuances).toHaveLength(1);
    expect(
      (row.transitions as { state: string }[]).map((t) => t.state),
    ).toEqual([
      'requested',
      'source_frozen',
      'generating',
      'verified',
      'issued',
    ]);
    expect(row.artifact_digest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(row.source_content_address).toBe(CONTENT_ADDRESS);
    expect(row.source_projection_id).toBe(PROJECTION);
    expect(row.retrieval_expires_at.getTime() - row.issued_at.getTime()).toBe(
      14 * 24 * 60 * 60 * 1000,
    );
    expect(requests[0].status).toBe('issued');
    const verdict = await verifier.verify(TENANT, {
      issuer_id: ISSUER,
      key_version: row.key_version,
      algorithm: 'ed25519',
      document_base64: storedArtifactBytes(issuances, row.id).toString(
        'base64',
      ),
      signature_base64: row.signature,
    });
    expect(verdict).toMatchObject({
      verified: true,
      digest: row.artifact_digest,
    });
  });

  it('the signed document carries only approved fields; the issuer never receives a client document', async () => {
    const { controller, req, issuances } = await setup();
    const row = await controller.issue(REQUEST, dto(), req);
    const artifact = JSON.parse(
      storedArtifactBytes(issuances, row.id).toString('utf8'),
    );
    expect(Object.keys(artifact.document).sort()).toEqual([
      'learner_name',
      'student_number',
    ]);
    expect(JSON.stringify(artifact)).not.toContain('MATH');
    const bodyWithDocument = plainToInstance(IssueTranscriptDto, {
      ...dto(),
      document_base64: 'AAAA',
    });
    const errors = await validate(bodyWithDocument, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(JSON.stringify(errors)).toContain('document_base64');
  });

  it('refuses a preparer acting as issuer with 403 and writes nothing', async () => {
    const { controller, req, issuances, signer } = await setup({
      requests: [request({ requested_by: ISSUER_USER })],
    });
    await expect(controller.issue(REQUEST, dto(), req)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(issuances).toHaveLength(0);
    expect(signer.sign).not.toHaveBeenCalled();
  });

  it('stops with 409 when the latest key version is revoked, and 409 when no key exists; no row, no signature', async () => {
    const revoked = await setup({ key: 'revoked' });
    await expect(
      revoked.controller.issue(REQUEST, dto(), revoked.req),
    ).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.KEY.REVOKED' },
    });
    expect(revoked.issuances).toHaveLength(0);
    expect(revoked.signer.sign).not.toHaveBeenCalled();

    const none = await setup({ key: 'none' });
    await expect(
      none.controller.issue(REQUEST, dto(), none.req),
    ).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.KEY.UNKNOWN' },
    });
    expect(none.issuances).toHaveLength(0);
  });

  it('refuses an issuance with no frozen GPA projection (422) and with no approved schema (422), writing nothing', async () => {
    const noSource = await setup({ projection: false });
    await expect(
      noSource.controller.issue(REQUEST, dto(), noSource.req),
    ).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.SOURCE.NOT_FROZEN' },
    });
    expect(noSource.issuances).toHaveLength(0);

    const noSchema = await setup({ schema: false });
    await expect(
      noSchema.controller.issue(REQUEST, dto(), noSchema.req),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(noSchema.issuances).toHaveLength(0);
  });

  it('refuses with 503 when no signing provider is configured, and writes nothing', async () => {
    const { controller, req, issuances, requests } = await setup({
      signer: new UnconfiguredTranscriptSigner(),
    });
    await expect(controller.issue(REQUEST, dto(), req)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(issuances).toHaveLength(0);
    expect(requests[0].status).toBe('pending');
  });

  it('FR-018 refuses issuance with TRANSCRIPT.TTL.NOT_CONFIGURED when the retention window is unset, and writes nothing', async () => {
    const { controller, req, issuances, requests } = await setup();
    delete process.env.TRANSCRIPT_RETENTION_MS;
    try {
      const error = await controller
        .issue(REQUEST, dto(), req)
        .catch((e: unknown) => e);
      expect((error as { getResponse(): unknown }).getResponse()).toMatchObject(
        { code: 'TRANSCRIPT.TTL.NOT_CONFIGURED' },
      );
    } finally {
      process.env.TRANSCRIPT_RETENTION_MS = String(14 * 24 * 60 * 60 * 1000);
    }
    expect(issuances).toHaveLength(0);
    expect(requests[0].status).toBe('pending');
  });

  it('a reissue takes the next issuance_no, supersedes the prior issuance, and never alters it', async () => {
    const { controller, req, issuances } = await setup();
    const first = await controller.issue(REQUEST, dto(), req);
    const before = JSON.stringify(issuances[0]);
    const second = await controller.issue(REQUEST, dto(), req);
    expect(second.issuance_no).toBe(2);
    expect(second.supersedes).toBe(first.id);
    expect(first.supersedes).toBeNull();
    expect(JSON.stringify(issuances[0])).toBe(before);
  });

  it('replays the same intent without a second issuance or signature, and refuses reuse for another request', async () => {
    const other = '40000000-0000-4000-8000-000000000002';
    const { controller, req, issuances, signer, requests, service } =
      await setup({
        requests: [request(), request({ id: other })],
      });
    const intent = dto();
    const first = await controller.issue(REQUEST, intent, req);
    const replay = await controller.issue(REQUEST, intent, req);
    expect(replay.id).toBe(first.id);
    expect(issuances).toHaveLength(1);
    expect(signer.sign).toHaveBeenCalledTimes(1);
    await expect(
      service.issue(TENANT, { userId: ISSUER_USER, roles: [] }, other, intent),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(requests).toHaveLength(2);
  });

  it('a sibling-school or cross-tenant request is a not-found, identical to a missing request, with no row', async () => {
    const sibling = await setup({
      inScope: false,
      requests: [request({ organization_id: 'school-2' })],
    });
    await expect(
      sibling.controller.issue(REQUEST, dto(), sibling.req),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(sibling.issuances).toHaveLength(0);

    const foreign = await setup({
      requests: [request({ tenant_id: 'tenant-B' })],
    });
    await expect(
      foreign.controller.issue(REQUEST, dto(), foreign.req),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      foreign.db.client.transcript_requests.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: REQUEST,
          tenant_id: TENANT,
          organization_id: { in: [SCHOOL] },
        },
      }),
    );
    expect(foreign.issuances).toHaveLength(0);
  });

  it('the state machine refuses a skipped or repeated step with a coded 409', () => {
    const start = startTrail(new Date());
    expect(() => advanceTrail(start, 'issued', new Date())).toThrow(
      ConflictException,
    );
    expect(() => advanceTrail(start, 'requested', new Date())).toThrow(
      ConflictException,
    );
    const next = advanceTrail(start, 'source_frozen', new Date());
    expect(next.map((t) => t.state)).toEqual(['requested', 'source_frozen']);
  });
});
