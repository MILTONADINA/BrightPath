import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  ConflictException,
  GoneException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { StreamableFile } from '@nestjs/common';
import { createHash, generateKeyPairSync, randomUUID, sign } from 'crypto';
import { TranscriptRetrievalController } from './transcript-retrieval.controller';
import { TranscriptRetrievalService } from './transcript-retrieval.service';
import { TranscriptCustodyService } from './transcript-custody.service';
import { TranscriptIssuanceService } from './transcript-issuance.service';
import { TranscriptIssuanceController } from './transcript-issuance.controller';
import { TranscriptIssuerKeyService } from './transcript-issuer-key.service';
import { TranscriptDocumentService } from './transcript-document.service';
import {
  MintRetrievalCapabilityDto,
  RecordTranscriptCustodyDto,
} from './dto/transcript-retrieval.dto';
import { IssueTranscriptDto } from './dto/transcript-issuance.dto';
import {
  fakePrisma,
  makeTable,
} from './transcript-issuer-key-fake.spec-helper';
import { storedArtifactBytes } from './transcript-issuance-fixture.spec-helper';
import { gradeStaffSchoolWhere } from './grades-read-authorization.helper';
import type { TranscriptSigner } from './transcript-signer.adapter';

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
 * FR-019 (BP-BLUEPRINT-0588-001): retrieval uses a short-lived, object-specific capability
 * bound to the minting user; the token is never stored in clear; e-mail carries a notice
 * only; retention closes retrieval (410); a physical handover is an append-only custody
 * record. Exercised through the controllers and services, after a real FR-018 issuance.
 */

const TENANT = 'tenant-A';
const ISSUER = 'univ-issuer-01';
const PREPARER = 'registrar-1';
const HOLDER = 'principal-1';
const SCHOOL = 'school-1';
const OTHER_USER = 'exam-officer-9';
const STUDENT = '30000000-0000-4000-8000-000000000001';
const REQUEST = '40000000-0000-4000-8000-000000000001';
const FIELDS = ['learner_name', 'student_number'];
const MINUTE = 60 * 1000;

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const PUBLIC_PEM = publicKey.export({ type: 'spki', format: 'pem' }) as string;
const sha256 = (value: string) =>
  createHash('sha256').update(value, 'utf8').digest('hex');

async function setup(opts: { inScope?: boolean } = {}) {
  const requests = [
    {
      id: REQUEST,
      tenant_id: TENANT,
      student_id: STUDENT,
      requested_by: PREPARER,
      organization_id: SCHOOL,
      status: 'pending',
      processed_by: null,
      processed_at: null,
    },
  ];
  const projections = [
    {
      id: '50000000-0000-4000-8000-000000000001',
      tenant_id: TENANT,
      student_id: STUDENT,
      version_no: 1,
      content_address: `sha256:${'b'.repeat(64)}`,
    },
  ];
  const issuances: Record<string, any>[] = [];
  const capabilities: Record<string, any>[] = [];
  const custody: Record<string, any>[] = [];
  // Scope is open while the fixture issues; a sibling-school case closes it afterwards.
  let scopeOpen = true;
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
    transcript_download_capabilities: makeTable(capabilities, [
      (r, d) => r.tenant_id === d.tenant_id && r.intent_id === d.intent_id,
      (r, d) => r.token_sha256 === d.token_sha256,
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
        user_id: HOLDER,
        tenant_id: TENANT,
        role: 'principal',
        organization_id: SCHOOL,
      },
    ]),
    transcript_custody_records: makeTable(custody, [
      (r, d) => r.tenant_id === d.tenant_id && r.intent_id === d.intent_id,
    ]),
    student_program_enrollments: {
      findFirst: jest.fn(async () => (scopeOpen ? { id: 'enr-1' } : null)),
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
  await keys.register(TENANT, PREPARER, {
    intent_id: randomUUID(),
    issuer_id: ISSUER,
    public_key_pem: PUBLIC_PEM,
    custody_ref: 'transcript.issuer.v1',
  });
  const documents = new TranscriptDocumentService(
    {
      generateTranscript: jest.fn(async () => ({
        student: {
          first_name: 'Ada',
          last_name: 'Lovelace',
          admission_number: 'ADM-1',
        },
        generatedAt: new Date('2026-11-01T00:00:00Z'),
        history: [{ course: 'MATH', grade: 'A' }],
      })),
    } as never,
    {
      findLatestApproved: jest.fn(async () => ({
        issuer_id: ISSUER,
        schema_version: 1,
        allowed_fields: [...FIELDS, 'issue_date'],
      })),
    } as never,
    audit as never,
    { assertReady: jest.fn(async () => undefined) } as never,
  );
  const signer: TranscriptSigner = {
    sign: jest.fn(async (_ref: string, bytes: Buffer) =>
      sign(null, bytes, privateKey),
    ),
  };
  const issuance = new TranscriptIssuanceService(
    db.client as never,
    audit as never,
    keys,
    documents,
    signer,
  );
  const issue = new TranscriptIssuanceController(issuance);
  const req = { user: { sub: HOLDER, tenant_id: TENANT } } as never;
  const issueDto = (): IssueTranscriptDto => ({
    intent_id: randomUUID(),
    issuer_id: ISSUER,
    requested_fields: FIELDS,
  });
  const row = await issue.issue(REQUEST, issueDto(), req);
  scopeOpen = opts.inScope !== false;
  const retrieval = new TranscriptRetrievalService(
    db.client as never,
    audit as never,
  );
  const custodyService = new TranscriptCustodyService(
    db.client as never,
    audit as never,
  );
  const controller = new TranscriptRetrievalController(
    retrieval,
    custodyService,
  );
  const as = (userId: string) =>
    ({ user: { sub: userId, tenant_id: TENANT } }) as never;
  return {
    db,
    audit,
    controller,
    issue,
    issueDto,
    req,
    as,
    row,
    issuances,
    capabilities,
    custody,
    requests,
  };
}

async function readStream(file: StreamableFile): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of file.getStream()) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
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

describe('FR-019 (BP-BLUEPRINT-0588-001) retrieval capability, notice, retention and custody', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('FR-019 refuses a new capability with TRANSCRIPT.TTL.NOT_CONFIGURED when the lifetime is unset', async () => {
    const env = await setup();
    delete process.env.TRANSCRIPT_RETRIEVAL_TTL_MS;
    try {
      const error = await env.controller
        .mint(
          env.row.id,
          { intent_id: randomUUID() } as MintRetrievalCapabilityDto,
          env.as(HOLDER),
        )
        .catch((e: unknown) => e);
      expect((error as { getResponse(): unknown }).getResponse()).toMatchObject(
        { code: 'TRANSCRIPT.TTL.NOT_CONFIGURED' },
      );
    } finally {
      process.env.TRANSCRIPT_RETRIEVAL_TTL_MS = String(5 * MINUTE);
    }
  });

  it('mints a 5-minute capability returned once, stores only its SHA-256, and the notice carries no transcript', async () => {
    const env = await setup();
    const minted = await env.controller.mint(
      env.row.id,
      { intent_id: randomUUID() } as MintRetrievalCapabilityDto,
      env.as(HOLDER),
    );
    expect(minted.replayed).toBe(false);
    expect(minted.capability).toEqual(expect.any(String));
    expect(minted.expires_at.getTime() - Date.now()).toBeLessThanOrEqual(
      5 * MINUTE + 1000,
    );
    const stored = env.db.client.transcript_download_capabilities.rows[0];
    expect(stored.token_sha256).toBe(sha256(minted.capability as string));
    expect(JSON.stringify(stored)).not.toContain(minted.capability as string);
    const notice = minted.email_notice?.body ?? '';
    expect(notice).not.toContain(minted.capability as string);
    expect(notice).not.toContain(
      storedArtifactBytes(env.issuances, env.row.id).toString('base64'),
    );
    expect(notice).toContain('No transcript is attached');
  });

  it('downloads the exact issued bytes with the capability and audits the read', async () => {
    const env = await setup();
    const minted = await env.controller.mint(
      env.row.id,
      { intent_id: randomUUID() } as never,
      env.as(HOLDER),
    );
    const file = await env.controller.download(
      env.row.id,
      minted.capability as string,
      env.as(HOLDER),
    );
    expect(file).toBeInstanceOf(StreamableFile);
    expect(
      (await readStream(file)).equals(
        storedArtifactBytes(env.issuances, env.row.id),
      ),
    ).toBe(true);
    expect(env.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'READ',
        resourceType: 'TranscriptIssuance',
      }),
    );
  });

  it('replays the same mint intent without a second capability or a token', async () => {
    const env = await setup();
    const intent = randomUUID();
    const first = await env.controller.mint(
      env.row.id,
      { intent_id: intent } as never,
      env.as(HOLDER),
    );
    const replay = await env.controller.mint(
      env.row.id,
      { intent_id: intent } as never,
      env.as(HOLDER),
    );
    expect(replay).toMatchObject({ replayed: true, capability: null });
    expect(replay.expires_at).toEqual(first.expires_at);
    expect(env.capabilities).toHaveLength(1);
  });

  it('is bound to the minting user: another holder of the token gets the same 404 as an unknown token', async () => {
    const env = await setup();
    const minted = await env.controller.mint(
      env.row.id,
      { intent_id: randomUUID() } as never,
      env.as(HOLDER),
    );
    const readsBefore = env.audit.logAwait.mock.calls.length;
    await expect(
      env.controller.download(
        env.row.id,
        minted.capability as string,
        env.as(OTHER_USER),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      env.controller.download(env.row.id, 'not-a-real-token', env.as(HOLDER)),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      env.controller.download(env.row.id, undefined, env.as(HOLDER)),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(env.audit.logAwait.mock.calls.length).toBe(readsBefore);
  });

  it('is object-specific: a capability for one issuance does not download a reissued issuance', async () => {
    const env = await setup();
    const minted = await env.controller.mint(
      env.row.id,
      { intent_id: randomUUID() } as never,
      env.as(HOLDER),
    );
    const reissued = await env.issue.issue(REQUEST, env.issueDto(), env.req);
    expect(reissued.issuance_no).toBe(2);
    await expect(
      env.controller.download(
        reissued.id,
        minted.capability as string,
        env.as(HOLDER),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('expires the capability after 5 minutes (410) while the issuance is still retained', async () => {
    const env = await setup();
    const minted = await env.controller.mint(
      env.row.id,
      { intent_id: randomUUID() } as never,
      env.as(HOLDER),
    );
    jest.useFakeTimers({
      doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
    });
    jest.setSystemTime(new Date(Date.now() + 6 * MINUTE));
    await expect(
      env.controller.download(
        env.row.id,
        minted.capability as string,
        env.as(HOLDER),
      ),
    ).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.RETRIEVAL.EXPIRED' },
    });
  });

  it('closes retrieval after the 14-day retention window (410) for both download and a new mint', async () => {
    const env = await setup();
    const minted = await env.controller.mint(
      env.row.id,
      { intent_id: randomUUID() } as never,
      env.as(HOLDER),
    );
    jest.useFakeTimers({
      doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
    });
    jest.setSystemTime(
      new Date(env.row.retrieval_expires_at.getTime() + MINUTE),
    );
    await expect(
      env.controller.download(
        env.row.id,
        minted.capability as string,
        env.as(HOLDER),
      ),
    ).rejects.toBeInstanceOf(GoneException);
    await expect(
      env.controller.mint(
        env.row.id,
        { intent_id: randomUUID() } as never,
        env.as(HOLDER),
      ),
    ).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.RETRIEVAL.EXPIRED' },
    });
  });

  it('records a physical handover once per intent, refuses a different recipient on the same intent, and refuses a future receipt', async () => {
    const env = await setup();
    const dto = {
      intent_id: randomUUID(),
      recipient_ref: 'RCPT-2026-0042',
      receipt_at: new Date(Date.now() - MINUTE).toISOString(),
    } as RecordTranscriptCustodyDto;
    const first = await env.controller.recordCustody(
      env.row.id,
      dto,
      env.as(HOLDER),
    );
    expect(first).toMatchObject({
      custody_kind: 'physical_issue',
      recipient_ref: 'RCPT-2026-0042',
    });
    const replay = await env.controller.recordCustody(
      env.row.id,
      dto,
      env.as(HOLDER),
    );
    expect(replay.id).toBe(first.id);
    expect(env.custody).toHaveLength(1);
    await expect(
      env.controller.recordCustody(
        env.row.id,
        { ...dto, recipient_ref: 'RCPT-OTHER' },
        env.as(HOLDER),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      env.controller.recordCustody(
        env.row.id,
        {
          intent_id: randomUUID(),
          recipient_ref: 'RCPT-FUTURE',
          receipt_at: new Date(Date.now() + 86400000).toISOString(),
        } as RecordTranscriptCustodyDto,
        env.as(HOLDER),
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('a sibling-school user gets the same 404 for mint, download and custody, with no capability or custody row', async () => {
    const env = await setup({ inScope: false });
    await expect(
      env.controller.mint(
        env.row.id,
        { intent_id: randomUUID() } as never,
        env.as(HOLDER),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      env.controller.recordCustody(
        env.row.id,
        {
          intent_id: randomUUID(),
          recipient_ref: 'R',
          receipt_at: new Date(0).toISOString(),
        } as RecordTranscriptCustodyDto,
        env.as(HOLDER),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(env.capabilities).toHaveLength(0);
    expect(env.custody).toHaveLength(0);
  });

  it('validates the mint and custody DTOs at the boundary', async () => {
    const mint = plainToInstance(MintRetrievalCapabilityDto, {
      intent_id: 'not-a-uuid',
    });
    expect((await validate(mint)).map((e) => e.property)).toContain(
      'intent_id',
    );
    const custody = plainToInstance(RecordTranscriptCustodyDto, {
      intent_id: randomUUID(),
      recipient_ref: '',
    });
    expect((await validate(custody)).map((e) => e.property).sort()).toEqual([
      'receipt_at',
      'recipient_ref',
    ]);
  });
});
