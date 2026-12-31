import { Logger } from '@nestjs/common';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { ProductionSignalService } from './production-signal.service';
import { OperationEvidencePublicationService } from './operation-evidence-publication.service';
import {
  artifactDigest,
  CHAIN_LINK_KINDS,
  MANDATORY_EVIDENCE_KINDS,
} from './api-provider-observability.helper';
import { ApiProviderObservabilityService } from './api-provider-observability.service';
import type { OperationEvidencePublication } from './operation-evidence-publication.helper';
import {
  LifecycleDb,
  ACTOR,
  NOW,
} from '../security-ops/security-governed-lifecycle.spec-helper';
import {
  seedProfile,
  SCHOOL_B,
  OTHER_TENANT,
} from '../security-ops/security-ops-fake-db.spec-helper';

const id = (n: number) =>
  `70000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const producerId = id(1);
const binding = {
  treeHash: 'a'.repeat(40),
  catalogueDigest: 'b'.repeat(64),
  environment: 'test',
};
const command: OperationEvidencePublication = {
  id: id(2),
  operationId: 'school.operation-1',
  linkKind: 'requirement',
  evidenceKind: null,
  declaredEvidenceKinds: [],
  reference: 'requirement-1',
  artifactDigest: artifactDigest(binding)!,
  producerId,
  supersedesId: null,
  reasonReference: 'collection-1',
  provenanceReference: 'pipeline-run-1',
  effectiveFrom: '2026-12-22T08:00:00Z',
  effectiveTo: '2027-01-01T00:00:00Z',
};
const response = (code: string) => ({ response: { code } });
function fixture() {
  const db = new LifecycleDb();
  seedProfile(db, ACTOR.userId);
  seedProfile(db, producerId);
  const source = {
    isNamedApprover: jest.fn().mockResolvedValue(true),
    currentBinding: () => binding,
    validateEvidence: jest.fn().mockResolvedValue('passed'),
  };
  const service = new OperationEvidencePublicationService(asPrisma(db), source);
  const signals = new ProductionSignalService();
  jest.spyOn(signals, 'record');
  const reader = new ApiProviderObservabilityService(asPrisma(db), signals);
  jest.spyOn(reader, 'currentBinding').mockReturnValue(binding);
  const read = () => reader.listOperationEvidence({}, NOW);
  return { db, service, source, reader, read, signals };
}

describe('J140 school-named artifact-bound collection', () => {
  it('appends independent validated provenance and atomic audit, with actor/body-bound retry', async () => {
    const { service, db, source } = fixture();
    const first = await service.record(ACTOR, command, NOW);
    expect(first.publication).toMatchObject({
      collector_id: ACTOR.userId,
      producer_id: producerId,
      result: 'passed',
      reason_reference: 'collection-1',
      provenance_reference: 'pipeline-run-1',
    });
    expect((await service.record(ACTOR, command, NOW)).replayed).toBe(true);
    expect(db.rows('operation_evidence_links')).toHaveLength(1);
    expect(db.rows('audit_facts')).toHaveLength(1);
    expect(db.rows('audit_facts')[0]).toMatchObject({
      decision: 'ALLOWED',
      tenant_id: ACTOR.tenantId,
      organization_id: ACTOR.schoolId,
    });
    expect(source.validateEvidence).toHaveBeenCalledTimes(1);
    expect(source.validateEvidence).toHaveBeenCalledWith(db, ACTOR, command);
    // The writer asks on its own transaction.
    expect(source.isNamedApprover).toHaveBeenCalledWith(
      ACTOR.schoolId,
      'operation_evidence_collection',
      ACTOR.userId,
      db,
    );
    await expect(
      service.record(ACTOR, { ...command, reference: 'changed' }, NOW),
    ).rejects.toMatchObject(response('OPERATION_EVIDENCE_STALE_OR_REUSED'));
    await expect(
      service.record(ACTOR, { ...command, id: id(3) }, NOW),
    ).rejects.toMatchObject(response('OPERATION_EVIDENCE_STALE_OR_REUSED'));
  });

  it('computes complete from real writers, then a retained failed correction makes it incomplete with no fallback', async () => {
    const { service, source, db, read } = fixture();
    let n = 10;
    for (const linkKind of CHAIN_LINK_KINDS.filter(
      (kind) => kind !== 'evidence',
    ))
      await service.record(
        ACTOR,
        { ...command, id: id(n++), linkKind, reference: `${linkKind}-1` },
        NOW,
      );
    let evidenceId = '';
    for (const evidenceKind of MANDATORY_EVIDENCE_KINDS) {
      const next = {
        ...command,
        id: id(n++),
        linkKind: 'evidence' as const,
        evidenceKind,
        reference: `test-${evidenceKind}`,
      };
      await service.record(ACTOR, next, NOW);
      if (evidenceKind === 'authorization_mutation') evidenceId = next.id;
    }
    expect((await read()).data[0].completion).toBe('complete');
    const immutable = db
      .rows('operation_evidence_links')
      .find((row) => row.id === evidenceId)!;
    const reference = immutable.reference;
    immutable.reference = 'tampered-evidence';
    expect((await read()).data[0].completion).toBe('incomplete');
    immutable.reference = reference;
    expect((await read()).data[0].completion).toBe('complete');
    source.validateEvidence.mockResolvedValue('failed');
    const failure = {
      ...command,
      id: id(30),
      linkKind: 'evidence' as const,
      evidenceKind: 'authorization_mutation' as const,
      supersedesId: evidenceId,
      reference: 'failed-run-1',
    };
    await expect(service.record(ACTOR, failure, NOW)).rejects.toMatchObject(
      response('OPERATION_EVIDENCE_RESULT_FAILED'),
    );
    expect((await read()).data[0]).toMatchObject({
      completion: 'incomplete',
      acceptance: 'incomplete',
    });
    expect(
      db
        .rows('operation_evidence_publications')
        .find((r) => r.id === failure.id)?.result,
    ).toBe('failed');
    expect(db.rows('audit_facts').at(-1)?.decision).toBe('DENIED');
    await expect(service.record(ACTOR, failure, NOW)).rejects.toMatchObject(
      response('OPERATION_EVIDENCE_RESULT_FAILED'),
    );
    expect(db.rows('operation_evidence_publications')).toHaveLength(11);
    source.validateEvidence.mockResolvedValue('passed');
    await service.record(
      ACTOR,
      {
        ...failure,
        id: id(31),
        supersedesId: failure.id,
        reference: 'corrected-run-1',
      },
      NOW,
    );
    expect((await read()).data[0].completion).toBe('complete');
    await expect(
      service.record(ACTOR, { ...failure, id: id(32) }, NOW),
    ).rejects.toMatchObject(response('OPERATION_EVIDENCE_STALE_OR_REUSED'));
  });

  it('retains invalid pipeline outcomes without treating unknown as clear', async () => {
    const { service, source, db, read } = fixture();
    source.validateEvidence.mockResolvedValue('invalid');
    await expect(service.record(ACTOR, command, NOW)).rejects.toMatchObject(
      response('OPERATION_EVIDENCE_RESULT_INVALID'),
    );
    expect(db.rows('operation_evidence_publications')[0].result).toBe(
      'invalid',
    );
    expect((await read()).data[0].links.requirement).toBe('missing');
  });

  it('refuses cross-school corrections, self-verification, revoked collectors and missing memberships', async () => {
    const { service, source, db } = fixture();
    await expect(
      service.record({ ...ACTOR, userId: producerId }, command, NOW),
    ).rejects.toMatchObject(response('OPERATION_EVIDENCE_COLLECTOR_REQUIRED'));
    await expect(
      service.record({ ...ACTOR, schoolId: SCHOOL_B }, command, NOW),
    ).rejects.toMatchObject(response('OPERATION_EVIDENCE_COLLECTOR_REQUIRED'));
    await expect(
      service.record(ACTOR, { ...command, producerId: id(99) }, NOW),
    ).rejects.toMatchObject(response('OPERATION_EVIDENCE_COLLECTOR_REQUIRED'));
    await service.record(ACTOR, command, NOW);
    source.isNamedApprover.mockResolvedValue(false);
    await expect(service.record(ACTOR, command, NOW)).rejects.toMatchObject(
      response('OPERATION_EVIDENCE_COLLECTOR_REQUIRED'),
    );
    source.isNamedApprover.mockResolvedValue(true);
    seedProfile(db, id(98), SCHOOL_B);
    seedProfile(db, id(97), SCHOOL_B);
    await expect(
      service.record(
        { ...ACTOR, schoolId: SCHOOL_B, userId: id(98) },
        { ...command, id: id(9), producerId: id(97), linkKind: 'recovery' },
        NOW,
      ),
    ).rejects.toMatchObject(response('OPERATION_EVIDENCE_STALE_OR_REUSED'));
    await expect(
      service.record(
        { ...ACTOR, schoolId: SCHOOL_B, userId: id(98) },
        { ...command, id: id(3), producerId: id(97), supersedesId: command.id },
        NOW,
      ),
    ).rejects.toMatchObject(response('OPERATION_EVIDENCE_STALE_OR_REUSED'));
    expect(db.rows('operation_evidence_publications')).toHaveLength(1);
  });

  it('rolls back link and provenance if atomic audit fails and supports a safe retry', async () => {
    const { service, db } = fixture();
    const facts = Reflect.get(db, 'audit_facts') as {
      create: (arg: object) => Promise<unknown>;
    };
    const spy = jest
      .spyOn(facts, 'create')
      .mockRejectedValue(new Error('audit unavailable'));
    await expect(service.record(ACTOR, command, NOW)).rejects.toMatchObject({
      code: 'AUDIT.WRITE.FAILED',
    });
    expect(db.rows('operation_evidence_publications')).toHaveLength(0);
    expect(db.rows('operation_evidence_links')).toHaveLength(0);
    spy.mockRestore();
    expect((await service.record(ACTOR, command, NOW)).replayed).toBe(false);
  });

  it('serializes competing corrections to one winner', async () => {
    const { service, db } = fixture();
    await service.record(ACTOR, command, NOW);
    const results = await Promise.allSettled(
      [id(4), id(5)].map((next) =>
        service.record(
          ACTOR,
          { ...command, id: next, supersedesId: command.id },
          NOW,
        ),
      ),
    );
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
    expect(db.rows('operation_evidence_publications')).toHaveLength(2);
  });

  it('keeps old unvalidated links, expired results and a missing recovery chain incomplete', async () => {
    const { db, service, reader } = fixture();
    db.seed('operation_evidence_links', {
      id: id(8),
      operation_id: command.operationId,
      link_kind: 'recovery',
      evidence_kind: null,
      declared_evidence_kinds: [],
      artifact_digest: command.artifactDigest,
      reference: 'legacy-recovery',
    });
    await service.record(ACTOR, command, NOW);
    const current = await reader.listOperationEvidence({}, NOW);
    expect(current.data[0].links.recovery).toBe('missing');
    const expired = await reader.listOperationEvidence(
      {},
      new Date('2027-01-02T00:00:00Z'),
    );
    expect(expired.data[0].links.requirement).toBe('missing');
    expect(expired.data[0].completion).toBe('incomplete');
    const early = await reader.listOperationEvidence(
      {},
      new Date('2026-12-22T07:00:00Z'),
    );
    expect(early.data[0].links.requirement).toBe('missing');
  });

  it('refuses unavailable bindings and an artifact mismatch rather than accepting a caller claim', async () => {
    const { db, source } = fixture();
    await expect(
      new OperationEvidencePublicationService(asPrisma(db)).record(
        ACTOR,
        command,
        NOW,
      ),
    ).rejects.toMatchObject(
      response('OPERATION_EVIDENCE_PUBLICATION_NOT_AVAILABLE'),
    );
    await expect(
      new OperationEvidencePublicationService(asPrisma(db), {
        ...source,
        currentBinding: () => null,
      }).record(ACTOR, command, NOW),
    ).rejects.toMatchObject(response('OPERATION_EVIDENCE_ARTIFACT_MISMATCH'));
  });

  it.each([
    { id: 'bad' },
    { operationId: 'bad operation' },
    { producerId: 'bad' },
    { supersedesId: 'bad' },
    { linkKind: 'unknown' },
    { evidenceKind: 'unknown' },
    { linkKind: 'evidence' },
    { reference: 'https://payload.test' },
    { artifactDigest: 'bad' },
    { reasonReference: '' },
    { provenanceReference: '' },
    { declaredEvidenceKinds: ['not-a-kind'] },
    { declaredEvidenceKinds: ['smoke', 'smoke'] },
    { effectiveFrom: 'bad' },
    { effectiveTo: 'bad' },
  ])('refuses malformed inputs before any effect: %j', async (over) => {
    const { service, db } = fixture();
    await expect(
      service.record(
        ACTOR,
        { ...command, ...over } as OperationEvidencePublication,
        NOW,
      ),
    ).rejects.toMatchObject(response('OPERATION_EVIDENCE_INVALID'));
    expect(db.writtenTables()).toEqual([]);
  });
});

describe('J140 membership, isolation, locking and denial log', () => {
  it('refuses a named collector who is not a current member of the school', async () => {
    const { service, db } = fixture();
    await expect(
      service.record({ ...ACTOR, userId: id(55) }, command, NOW),
    ).rejects.toMatchObject(response('OPERATION_EVIDENCE_COLLECTOR_REQUIRED'));
    expect(db.writtenTables()).toEqual([]);
  });

  it('lets another school or tenant neither add to nor supersede a held slot', async () => {
    const { service, db } = fixture();
    await service.record(ACTOR, command, NOW);
    const foreign = [
      { ...ACTOR, schoolId: SCHOOL_B, userId: id(60) },
      // Same school id in another tenant: only the tenant predicate differs.
      { ...ACTOR, tenantId: OTHER_TENANT, userId: id(62) },
    ];
    for (const [index, actor] of foreign.entries()) {
      const producer = id(61 + index * 2);
      seedProfile(db, actor.userId, actor.schoolId, actor.tenantId);
      seedProfile(db, producer, actor.schoolId, actor.tenantId);
      for (const attempt of [
        { ...command, producerId: producer, id: id(70), linkKind: 'recovery' },
        {
          ...command,
          producerId: producer,
          id: id(71),
          supersedesId: command.id,
        },
      ] as OperationEvidencePublication[])
        await expect(service.record(actor, attempt, NOW)).rejects.toMatchObject(
          response('OPERATION_EVIDENCE_STALE_OR_REUSED'),
        );
    }
    expect(db.rows('operation_evidence_links')).toHaveLength(1);
    expect(db.rows('operation_evidence_publications')).toHaveLength(1);
    expect(db.rows('audit_facts')).toHaveLength(1);
  });

  it('predicates tenant and school on membership and replay reads', async () => {
    const { service, db } = fixture();
    await service.record(ACTOR, command, NOW);
    await service.record(ACTOR, command, NOW);
    const reads = db.calls.filter(
      (call) =>
        call.op === 'findFirst' &&
        ['profiles', 'operation_evidence_publications'].includes(call.table),
    );
    expect(reads).toHaveLength(6);
    for (const call of reads)
      expect(call.args.where).toMatchObject({
        tenant_id: ACTOR.tenantId,
        organization_id: ACTOR.schoolId,
      });
  });

  it('serializes writers on the operation and artifact lock', async () => {
    const { service, db } = fixture();
    const raw = jest.spyOn(db, '$executeRaw');
    await service.record(ACTOR, command, NOW);
    expect((raw.mock.calls[0][0] as { values: unknown[] }).values[0]).toBe(
      `operation-evidence-publication:${JSON.stringify([command.operationId, command.artifactDigest])}`,
    );
  });

  it('logs a denied collector without any identifier or command content', async () => {
    const { service, source } = fixture();
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    source.isNamedApprover.mockResolvedValue(false);
    await expect(service.record(ACTOR, command, NOW)).rejects.toMatchObject(
      response('OPERATION_EVIDENCE_COLLECTOR_REQUIRED'),
    );
    expect(warn.mock.calls).toEqual([['Evidence collection denied']]);
    warn.mockRestore();
  });
});
