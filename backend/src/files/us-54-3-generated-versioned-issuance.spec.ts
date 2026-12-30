import { IssuedDocumentRequestService } from './issued-document-request.service';
import { IssuedDocumentGenerationService } from './issued-document-generation.service';
import { IssuedDocumentIssueService } from './issued-document-issue.service';
import { IssuedDocumentReadService } from './issued-document-read.service';
import { ISSUED_BUCKET } from './file-object-store.port';
import { ISSUANCE_STALE_SECONDS } from './issued-document.types';
import { canonicalJson } from './issued-document-freeze.helper';
import {
  fakePrisma,
  grantCapabilities,
  InMemoryObjectStore,
  scope,
} from './file-lifecycle.spec-helper';
import {
  FakeKeyring,
  FakeReportProducer,
  SUBJECT,
} from './issued-document.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';

function harness() {
  const prisma = fakePrisma();
  const store = new InMemoryObjectStore();
  const producer = new FakeReportProducer();
  const keyring = new FakeKeyring();
  const p = prisma as unknown as PrismaService;
  return {
    prisma,
    store,
    producer,
    requests: new IssuedDocumentRequestService(p, [producer]),
    generation: new IssuedDocumentGenerationService(p, store, [producer]),
    issuer: new IssuedDocumentIssueService(p, store, keyring),
    reader: new IssuedDocumentReadService(p, store, keyring),
  };
}

/** Deterministic PRNG so the interleavings are seeded and repeatable. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const intent = (n: number) =>
  `99999999-9999-4999-8999-${String(n).padStart(12, '0')}`;

describe('US-54.3 issued documents are generated, versioned and content-addressed', () => {
  beforeEach(() => grantCapabilities('all'));
  afterEach(() => jest.restoreAllMocks());

  it('SC-004: a source change during generation yields one complete version or a typed conflict (1,000 seeded interleavings)', async () => {
    const random = mulberry32(54);
    let conflicts = 0;
    let verified = 0;
    for (let i = 0; i < 1000; i += 1) {
      const h = harness();
      const changeDuringRender = random() < 0.5;
      const { id } = await h.requests.request(scope(), {
        intentId: intent(i),
        purpose: 'report_card',
        subjectId: SUBJECT,
        locale: 'en-KE',
      });
      const frozen = canonicalJson(
        h.prisma.issued_documents.rows[0].source_set,
      );
      if (changeDuringRender) {
        h.producer.duringRender = () => {
          h.producer.live = {
            results: [
              { subject: 'math', score: Math.floor(random() * 100) + 101 },
            ],
          };
        };
      }
      const outcome = await h.generation.generate(scope(), id).then(
        (v) => v.state,
        (e: { code?: string }) => e.code,
      );
      const row = h.prisma.issued_documents.rows[0];
      if (outcome === 'VERIFIED') {
        verified += 1;
        const bytes = (await h.store.readObject(
          ISSUED_BUCKET,
          row.artifact_ref as string,
        ))!.bytes.toString();
        expect(bytes.endsWith(frozen)).toBe(true);
      } else {
        conflicts += 1;
        expect(outcome).toBe('DOCUMENT.SOURCE.CONFLICT');
        expect(row.state).toBe('CONFLICT');
        await expect(h.issuer.issue(scope(), id)).rejects.toMatchObject({
          code: 'DOCUMENT.STATE.INVALID',
        });
      }
    }
    expect(conflicts).toBeGreaterThan(0);
    expect(verified).toBeGreaterThan(0);
  });

  it('SC-005: a generation killed before verification exposes state and age, issues nothing, and retries the same frozen generation', async () => {
    const h = harness();
    const { id } = await h.requests.request(scope(), {
      intentId: intent(5001),
      purpose: 'report_card',
      subjectId: SUBJECT,
      locale: 'en-KE',
    });
    const row = h.prisma.issued_documents.rows[0];
    const frozenDigest = row.source_digest;
    // Process killed after the GENERATING claim, before any verification.
    Object.assign(row, {
      state: 'GENERATING',
      state_changed_at: new Date(
        Date.now() - (ISSUANCE_STALE_SECONDS + 5) * 1000,
      ),
    });

    const visible = await h.reader.get(scope(), id);
    expect(visible).toMatchObject({ state: 'GENERATING', stuck: true });
    expect(visible.ageSeconds).toBeGreaterThan(ISSUANCE_STALE_SECONDS);
    await expect(h.issuer.issue(scope(), id)).rejects.toMatchObject({
      code: 'DOCUMENT.STATE.INVALID',
    });
    await expect(h.reader.readArtifact(scope(), id)).rejects.toMatchObject({
      code: 'DOCUMENT.STATE.INVALID',
    });

    await expect(h.generation.generate(scope(), id)).resolves.toMatchObject({
      state: 'VERIFIED',
    });
    expect(h.prisma.issued_documents.rows[0].source_digest).toBe(frozenDigest);
    await expect(h.issuer.issue(scope(), id)).resolves.toMatchObject({
      state: 'ISSUED',
    });
  });

  it('a corrected source produces a linked corrected issue and retains the prior artifact', async () => {
    const h = harness();
    const first = await h.requests.request(scope(), {
      intentId: intent(6001),
      purpose: 'report_card',
      subjectId: SUBJECT,
      locale: 'en-KE',
    });
    await h.generation.generate(scope(), first.id);
    await h.issuer.issue(scope(), first.id);
    const priorRef = h.prisma.issued_documents.rows[0].artifact_ref as string;

    h.producer.live = { results: [{ subject: 'math', score: 74 }] };
    const corrected = await h.requests.request(scope(), {
      intentId: intent(6002),
      purpose: 'report_card',
      subjectId: SUBJECT,
      locale: 'en-KE',
      supersedesId: first.id,
    });
    await h.generation.generate(scope(), corrected.id);
    await expect(h.issuer.issue(scope(), corrected.id)).resolves.toMatchObject({
      state: 'ISSUED',
      supersedesId: first.id,
    });
    expect(await h.store.readObject(ISSUED_BUCKET, priorRef)).not.toBeNull();
    expect(h.prisma.issued_documents.rows[0].state).toBe('ISSUED');
  });

  it('a conflicted generation is corrected by a new linked issue, never by editing the conflicted row', async () => {
    const h = harness();
    const { id } = await h.requests.request(scope(), {
      intentId: intent(7001),
      purpose: 'report_card',
      subjectId: SUBJECT,
      locale: 'en-KE',
    });
    h.producer.duringRender = () => {
      h.producer.live = { results: [{ subject: 'math', score: 12 }] };
    };
    await expect(h.generation.generate(scope(), id)).rejects.toMatchObject({
      code: 'DOCUMENT.SOURCE.CONFLICT',
    });
    h.producer.duringRender = undefined;
    await expect(h.generation.generate(scope(), id)).rejects.toMatchObject({
      code: 'DOCUMENT.STATE.INVALID',
    });
    const corrected = await h.requests.request(scope(), {
      intentId: intent(7002),
      purpose: 'report_card',
      subjectId: SUBJECT,
      locale: 'en-KE',
      supersedesId: id,
    });
    await expect(
      h.generation.generate(scope(), corrected.id),
    ).resolves.toMatchObject({ state: 'VERIFIED' });
    expect(h.prisma.issued_documents.rows[0]).toMatchObject({
      state: 'CONFLICT',
      conflict_reason: 'SOURCE_CHANGED_DURING_GENERATION',
    });
  });
});
