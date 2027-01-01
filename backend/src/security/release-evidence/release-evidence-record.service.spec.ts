import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { handlerRequest } from '../../auth/duty-conflicts/injected-double.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { DomainException } from '../../common/errors/domain.exception';
import { PrismaService } from '../../prisma/prisma.service';
import { declaredResponseKeys } from '../../common/validation/response-projection';
import {
  RecordReleaseEvidenceDto,
  ReleaseEvidenceRecordDto,
} from './record-release-evidence.dto';
import {
  RELEASE_EVIDENCE_PRODUCER_AUTHORITY,
  RefusingReleaseEvidenceProducerAuthority,
  type ReleaseEvidenceProducer,
} from './release-evidence-producer.port';
import { ReleaseEvidenceListService } from './release-evidence-list.service';
import { ReleaseEvidenceRecordService } from './release-evidence-record.service';
import { ReleaseEvidenceController } from './release-evidence.controller';
import {
  ARTIFACT,
  CATALOGUE,
  fakeStore,
  INTENT,
  PRODUCER,
  RELEASE,
  uniqueViolation,
  validBody,
} from './release-evidence.spec-helper';

const req = handlerRequest({ user: { sub: 'u', tenant_id: 't' } });

async function service(
  producer: ReleaseEvidenceProducer | null,
  given?: Awaited<ReturnType<typeof fakeStore>>,
) {
  const store = given ?? (await fakeStore());
  const authority = { authorise: jest.fn().mockResolvedValue(producer) };
  return {
    store,
    authority,
    service: new ReleaseEvidenceRecordService(store.prisma, authority),
  };
}

async function refusalCode(run: Promise<unknown>): Promise<string> {
  try {
    await run;
  } catch (error) {
    if (error instanceof DomainException) return String(error.code);
    throw error;
  }
  throw new Error('the request was accepted');
}

describe('release evidence recording (FR-023)', () => {
  it('AC2 an authorised producer appends one record bound to the release', async () => {
    const { service: s, store } = await service(PRODUCER);
    const view = await s.record(req, validBody());
    expect(store.records).toHaveLength(1);
    expect(store.records[0]).toMatchObject({
      release_manifest_digest: RELEASE,
      artifact_digest: ARTIFACT,
      catalogue_digest: CATALOGUE,
      surface: 'backend',
      kind: 'SCAN',
      result: 'PASS',
      population_count: 12,
      recorded_by: PRODUCER.producerId,
      recorded_by_kind: 'RELEASE_PIPELINE',
      intent_id: INTENT,
      supersedes_id: null,
    });
    expect(store.records[0]).not.toHaveProperty('captured_at_from_request');
    expect(view).toMatchObject({ id: store.records[0].id, kind: 'SCAN' });
    expect(store.audits).toEqual([
      expect.objectContaining({
        action: 'release.evidence.recorded',
        resource_id: store.records[0].id,
        actor_id: PRODUCER.producerId,
      }),
    ]);
  });

  it('AC2 the default producer authority refuses and nothing is read or written', async () => {
    const store = await fakeStore();
    const s = new ReleaseEvidenceRecordService(
      store.prisma,
      new RefusingReleaseEvidenceProducerAuthority(),
    );
    expect(await refusalCode(s.record(req, validBody()))).toBe(
      'SECURITY.CAPABILITY.DENIED',
    );
    expect(store.releaseReads).toBe(0);
    expect(store.records).toHaveLength(0);
    expect(store.audits).toHaveLength(0);
  });

  it.each([
    ['artifact_digest', 'A'.repeat(64)],
    ['artifact_digest', 'abc'],
    ['release_manifest_digest', 'z'.repeat(64)],
    ['tree_hash', 'a'.repeat(39)],
  ])('AC2 a malformed %s is refused and writes nothing', async (key, value) => {
    const { service: s, store } = await service(PRODUCER);
    expect(
      await refusalCode(s.record(req, { ...validBody(), [key]: value })),
    ).toBe('VALIDATION.FIELD_INVALID');
    expect(store.records).toHaveLength(0);
  });

  it('AC2 an unknown release is refused and writes nothing', async () => {
    const { service: s, store } = await service(PRODUCER);
    expect(
      await refusalCode(
        s.record(req, {
          ...validBody(),
          release_manifest_digest: 'e'.repeat(64),
        }),
      ),
    ).toBe('RELEASE.MANIFEST.NOT_FOUND');
    expect(store.records).toHaveLength(0);
  });

  it("AC2 a digest that is not the release's artifact is refused", async () => {
    const { service: s, store } = await service(PRODUCER);
    expect(
      await refusalCode(
        s.record(req, { ...validBody(), artifact_digest: 'f'.repeat(64) }),
      ),
    ).toBe('RELEASE.PROVENANCE.BROKEN');
    expect(store.records).toHaveLength(0);
  });

  it('AC2 a release with no usable catalogue digest is not a release', async () => {
    const store = await fakeStore();
    store.catalogueDigest = 'unknown';
    const { service: s } = await service(PRODUCER, store);
    expect(await refusalCode(s.record(req, validBody()))).toBe(
      'RELEASE.MANIFEST.NOT_FOUND',
    );
    expect(store.records).toHaveLength(0);
  });

  it('AC2 a replayed request is applied once and returns the same record', async () => {
    const { service: s, store } = await service(PRODUCER);
    const first = await s.record(req, validBody());
    const second = await s.record(req, validBody());
    expect(second).toEqual(first);
    expect(store.records).toHaveLength(1);
    expect(store.audits).toHaveLength(1);
  });

  it('AC2 the same intent with other content or another producer is refused', async () => {
    const { service: s, store, authority } = await service(PRODUCER);
    await s.record(req, validBody());
    expect(
      await refusalCode(s.record(req, { ...validBody(), result: 'FAIL' })),
    ).toBe('IDEMPOTENCY.KEY.REUSED_WITH_DIFFERENT_REQUEST');
    authority.authorise.mockResolvedValue({
      producerId: '99999999-9999-4999-8999-999999999999',
      producerKind: 'PLATFORM_OPERATOR',
    });
    expect(await refusalCode(s.record(req, validBody()))).toBe(
      'IDEMPOTENCY.KEY.REUSED_WITH_DIFFERENT_REQUEST',
    );
    expect(store.records).toHaveLength(1);
  });

  it('AC2 a lost race on the same intent returns the winner', async () => {
    const store = await fakeStore();
    const { service: s } = await service(PRODUCER, store);
    store.hideIntentOnce = true;
    const first = await s.record(req, validBody());
    store.hideIntentOnce = true;
    const second = await s.record(req, validBody());
    expect(second).toEqual(first);
    expect(store.records).toHaveLength(1);
  });

  it('AC2 an indeterminate write failure is not reported as recorded', async () => {
    const store = await fakeStore();
    store.failWrite = new Error('connection lost');
    const { service: s } = await service(PRODUCER, store);
    await expect(s.record(req, validBody())).rejects.toThrow('connection lost');
  });
});

describe('release evidence corrections (FR-024)', () => {
  const nextIntent = '22222222-2222-4222-8222-222222222222';

  it('AC3 a correction appends a successor and keeps the superseded record', async () => {
    const { service: s, store } = await service(PRODUCER);
    const first = await s.record(req, validBody());
    const second = await s.record(req, {
      ...validBody(),
      intent_id: nextIntent,
      result: 'FAIL',
      supersedes_id: first.id,
    });
    expect(second.supersedes_id).toBe(first.id);
    expect(store.records.map((r) => r.result)).toEqual(['PASS', 'FAIL']);
  });

  it('AC3 a correction of an unknown record is refused', async () => {
    const { service: s, store } = await service(PRODUCER);
    expect(
      await refusalCode(
        s.record(req, { ...validBody(), supersedes_id: nextIntent }),
      ),
    ).toBe('SECURITY.RECORD.NOT_FOUND');
    expect(store.records).toHaveLength(0);
  });

  it.each([{ kind: 'SBOM' as const }, { surface: 'portal' as const }])(
    'AC3 a correction outside its lineage (%o) is refused',
    async (change) => {
      const { service: s, store } = await service(PRODUCER);
      const first = await s.record(req, validBody());
      expect(
        await refusalCode(
          s.record(req, {
            ...validBody(),
            ...change,
            intent_id: nextIntent,
            supersedes_id: first.id,
          }),
        ),
      ).toBe('RELEASE.STATE.CONFLICT');
      expect(store.records).toHaveLength(1);
    },
  );

  it('AC3 only the newest record of its lineage can be superseded', async () => {
    const { service: s, store } = await service(PRODUCER);
    const first = await s.record(req, validBody());
    await s.record(req, { ...validBody(), intent_id: nextIntent });
    expect(
      await refusalCode(
        s.record(req, {
          ...validBody(),
          intent_id: '33333333-3333-4333-8333-333333333333',
          supersedes_id: first.id,
        }),
      ),
    ).toBe('RELEASE.STATE.CONFLICT');
    expect(store.records).toHaveLength(2);
  });

  it.each([
    uniqueViolation(),
    new Error('release evidence lineage: target is not the newest record'),
  ])(
    'AC3 a database lineage refusal (%s) is a state conflict',
    async (error) => {
      const store = await fakeStore();
      const { service: s } = await service(PRODUCER, store);
      store.failWrite = error;
      expect(await refusalCode(s.record(req, validBody()))).toBe(
        'RELEASE.STATE.CONFLICT',
      );
    },
  );
});

describe('release evidence HTTP handoff (FR-023)', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const meta = { type: 'body' as const, metatype: RecordReleaseEvidenceDto };

  it.each([
    { artifact_digest: 'short' },
    { kind: 'OTHER' },
    { result: 'SKIPPED' },
    { population_count: -1 },
    { intent_id: 'x' },
    { recorded_by: PRODUCER.producerId },
    { catalogue_digest: CATALOGUE },
  ])('AC2 the DTO refuses %o', async (change) => {
    await expect(
      pipe.transform({ ...validBody(), ...change }, meta),
    ).rejects.toThrow();
  });

  it('AC2 the exact wire fields reach the record, and the key header is required', async () => {
    const store = await fakeStore();
    const moduleRef = await Test.createTestingModule({
      controllers: [ReleaseEvidenceController],
      providers: [
        ReleaseEvidenceRecordService,
        { provide: ReleaseEvidenceListService, useValue: {} },
        { provide: PrismaService, useValue: store.prisma },
        {
          provide: RELEASE_EVIDENCE_PRODUCER_AUTHORITY,
          useValue: { authorise: async () => PRODUCER },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const app = moduleRef.createNestApplication();
    app.useGlobalPipes(pipe);
    await app.init();
    try {
      await request(app.getHttpServer())
        .post('/security/release-evidence')
        .send(validBody())
        .expect(400);
      expect(store.records).toHaveLength(0);
      const res = await request(app.getHttpServer())
        .post('/security/release-evidence')
        .set('Idempotency-Key', INTENT)
        .send(validBody())
        .expect(201);
      expect(res.body).toMatchObject({
        release_manifest_digest: RELEASE,
        artifact_digest: ARTIFACT,
        recorded_by: PRODUCER.producerId,
      });
      expect(store.records).toHaveLength(1);
      expect(Object.keys(res.body as object).sort()).toEqual(
        declaredResponseKeys(ReleaseEvidenceRecordDto).sort(),
      );
    } finally {
      await app.close();
    }
  });
});
