import {
  CallHandler,
  ConflictException,
  ExecutionContext,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Test } from '@nestjs/testing';
import { Request } from 'express';
import { defer, lastValueFrom } from 'rxjs';
import { AuditService } from '../audit/audit.service';
import { UserRole } from '../auth/roles.decorator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { PrismaService } from '../prisma/prisma.service';
import { AdmissionsEvidenceController } from './admissions-evidence.controller';
import { AdmissionsEvidenceRequestService } from './admissions-evidence-request.service';
import { AdmissionsIdempotencyKeyGuard } from './admissions-idempotency-key.guard';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import {
  admissionsScopeProviders,
  userRolesDouble,
} from './testing/admissions-scope-test-double';
import { outboxDelegate } from './testing/admissions-outbox-test-double';
import { RequestEvidenceDto } from './dto/request-evidence.dto';

// FR-019 (INV-CONC-008): the shared IdempotencyInterceptor binds the Idempotency-Key
// to the actor, scope and request content, and the admissions route refuses an
// effectful call without a key. The interceptor runs for real, in front of the real
// evidence controller, against a stateful key store.

const TENANT = '10000000-0000-0000-0000-00000000f019';
const SCHOOL = '20000000-0000-0000-0000-00000000f119';
const APPLICATION = '30000000-0000-0000-0000-00000000f119';
const POLICY = '40000000-0000-0000-0000-00000000f119';
const ACTOR = '50000000-0000-0000-0000-00000000f119';
const FR019_EVIDENCE_IDEMPOTENCY_VALUE = 'intent-fr019-evidence-01';

type Row = Record<string, unknown>;
type StoredKey = { response: unknown; expires_at: Date };

/** Stateful idempotency_keys store with the unique-key behaviour the interceptor relies on. */
function createKeyStore() {
  const rows = new Map<string, StoredKey>();
  const duplicate = Object.assign(new Error('unique'), { code: 'P2002' });
  return {
    rows,
    idempotency_keys: {
      create: async ({ data }: { data: StoredKey & { key: string } }) => {
        if (rows.has(data.key)) throw duplicate;
        rows.set(data.key, {
          response: data.response,
          expires_at: data.expires_at,
        });
        return {};
      },
      findFirst: async ({ where }: { where: { key: string } }) =>
        rows.get(where.key) ?? null,
      update: async ({
        where,
        data,
      }: {
        where: { key: string };
        data: StoredKey;
      }) => {
        rows.set(where.key, { ...(rows.get(where.key) as StoredKey), ...data });
        return {};
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { key: string };
        data: StoredKey;
      }) => {
        const row = rows.get(where.key);
        if (!row) return { count: 0 };
        rows.set(where.key, { ...row, ...data });
        return { count: 1 };
      },
      deleteMany: async () => ({ count: 0 }),
    },
  };
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => row[key] === value);
}

function createAdmissionsDouble() {
  const evidence: Row[] = [];
  const tables: Record<string, Row[]> = {
    admission_applications: [
      {
        id: APPLICATION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state: 'SUBMITTED',
        version: 1,
      },
    ],
    admission_policy_versions: [
      {
        id: POLICY,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        policy_kind: 'EVIDENCE_CRITERIA',
        version: 1,
        allowed_evidence_purposes: ['BIRTH_CERTIFICATE', 'PASSPORT'],
        deadline_policy_ref: 'DEADLINE-POLICY-FR019',
      },
    ],
  };
  const delegate = (name: string, store: Row[]) => ({
    findFirst: async (args: { where?: Row }) =>
      store.find((row) => matches(row, args.where)) ?? null,
    create: async (args: { data: Row }) => {
      const row: Row = { id: `req-${store.length + 1}`, ...args.data };
      store.push(row);
      return row;
    },
    __name: name,
  });
  const prisma = {
    admission_outbox: outboxDelegate(),
    user_roles: userRolesDouble(TENANT, [
      { role: UserRole.REGISTRAR, organization_id: SCHOOL },
    ]),
    admission_applications: delegate(
      'admission_applications',
      tables.admission_applications,
    ),
    admission_policy_versions: delegate(
      'admission_policy_versions',
      tables.admission_policy_versions,
    ),
    admission_evidence_requests: delegate(
      'admission_evidence_requests',
      evidence,
    ),
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> =>
      fn(prisma),
  };
  return { prisma, evidence };
}

function request(
  body: Partial<RequestEvidenceDto>,
  headers: Record<string, string>,
) {
  return {
    method: 'POST',
    path: `/api/v1/admissions/applications/${APPLICATION}/evidence-requests`,
    url: `/api/v1/admissions/applications/${APPLICATION}/evidence-requests`,
    headers,
    user: { sub: ACTOR, tenant_id: TENANT },
    body,
    query: {},
    params: { id: APPLICATION },
  } as unknown as Request;
}

function dto(purpose: string, intent: string): RequestEvidenceDto {
  return Object.assign(new RequestEvidenceDto(), {
    intent_id: intent,
    organization_id: SCHOOL,
    purpose,
  });
}

async function buildHarness() {
  const admissions = createAdmissionsDouble();
  const keys = createKeyStore();
  const moduleRef = await Test.createTestingModule({
    controllers: [AdmissionsEvidenceController],
    providers: [
      AdmissionsEvidenceRequestService,
      AdmissionsReleaseGuard,
      { provide: PrismaService, useValue: admissions.prisma },
      ...admissionsScopeProviders(admissions.prisma),
      {
        provide: AuditService,
        useValue: { logAwait: jest.fn().mockResolvedValue(undefined) },
      },
    ],
  }).compile();
  const controller = moduleRef.get(AdmissionsEvidenceController);
  const interceptor = new IdempotencyInterceptor(
    keys as unknown as PrismaService,
  );
  /** Runs one effectful call through the real interceptor into the real handler. */
  const send = (
    req: Request,
    purpose: string,
    intent: string,
  ): Promise<unknown> => {
    const context = {
      switchToHttp: () => ({ getRequest: () => req }),
      getHandler: () => send,
      getClass: () => AdmissionsEvidenceController,
    } as unknown as ExecutionContext;
    const next: CallHandler = {
      handle: () =>
        defer(() =>
          controller.requestEvidence(req, APPLICATION, dto(purpose, intent)),
        ),
    };
    return lastValueFrom(interceptor.intercept(context, next));
  };
  return { controller, send, admissions, keys };
}

function codeOf(error: unknown): unknown {
  if (error instanceof ConflictException) {
    const body = error.getResponse() as { code?: string };
    return body.code;
  }
  if (error instanceof DomainException) return error.code;
  return undefined;
}

describe('BP-ADMISSION-IDEMPOTENCY (FR-019)', () => {
  it('binds the Idempotency-Key guard to every effectful admissions controller', () => {
    for (const controller of [AdmissionsEvidenceController]) {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        controller,
      ) as unknown[];
      expect(guards).toContain(AdmissionsIdempotencyKeyGuard);
      expect(guards.indexOf(AdmissionsIdempotencyKeyGuard)).toBeGreaterThan(
        guards.indexOf(AdmissionsReleaseGuard),
      );
    }
  });

  it('refuses an effectful admissions call that carries no Idempotency-Key', () => {
    const guard = new AdmissionsIdempotencyKeyGuard();
    const context = (headers: Record<string, string>) =>
      ({
        switchToHttp: () => ({ getRequest: () => ({ headers }) }),
      }) as unknown as ExecutionContext;

    expect(() => guard.canActivate(context({}))).toThrow(DomainException);
    expect(() =>
      guard.canActivate(context({ 'idempotency-key': '  ' })),
    ).toThrow(DomainException);
    try {
      guard.canActivate(context({}));
    } catch (error) {
      expect(codeOf(error)).toBe(ErrorCode.IDEMPOTENCY_KEY_REQUIRED);
    }
    expect(
      guard.canActivate(
        context({ 'x-idempotency-key': FR019_EVIDENCE_IDEMPOTENCY_VALUE }),
      ),
    ).toBe(true);
  });

  it('replays the stored response for the same key and the same body without a second effect', async () => {
    const { send, admissions } = await buildHarness();
    const headers = { 'idempotency-key': FR019_EVIDENCE_IDEMPOTENCY_VALUE };

    const first = await send(
      request(dto('BIRTH_CERTIFICATE', 'intent-fr019-replay-01'), headers),
      'BIRTH_CERTIFICATE',
      'intent-fr019-replay-01',
    );
    const replay = await send(
      request(dto('BIRTH_CERTIFICATE', 'intent-fr019-replay-01'), headers),
      'BIRTH_CERTIFICATE',
      'intent-fr019-replay-01',
    );

    expect(replay).toEqual(first);
    expect(admissions.evidence).toHaveLength(1);
  });

  it('answers the same key with a different body IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST and runs nothing', async () => {
    const { send, admissions } = await buildHarness();
    const headers = { 'idempotency-key': FR019_EVIDENCE_IDEMPOTENCY_VALUE };
    await send(
      request(dto('BIRTH_CERTIFICATE', 'intent-fr019-body-01'), headers),
      'BIRTH_CERTIFICATE',
      'intent-fr019-body-01',
    );

    const changedBody = { ...dto('PASSPORT', 'intent-fr019-body-02') };
    const attempt = await send(
      request(changedBody, headers),
      'PASSPORT',
      'intent-fr019-body-02',
    ).then(
      () => undefined,
      (error: unknown) => error,
    );

    expect(codeOf(attempt)).toBe(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    );
    expect(admissions.evidence).toHaveLength(1);
  });

  it('refuses a reused intent_id with a changed body through a new key, with one stored request', async () => {
    const { controller, admissions } = await buildHarness();
    await controller.requestEvidence(
      request({}, {}),
      APPLICATION,
      dto('BIRTH_CERTIFICATE', 'intent-fr019-intent-01'),
    );

    const attempt = await controller
      .requestEvidence(
        request({}, {}),
        APPLICATION,
        dto('PASSPORT', 'intent-fr019-intent-01'),
      )
      .then(
        () => undefined,
        (error: unknown) => error,
      );

    expect(codeOf(attempt)).toBe(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    );
    expect(admissions.evidence).toHaveLength(1);
  });
});
