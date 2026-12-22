import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import express, { type Request as ExpressRequest } from 'express';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { OperationEvidencePublicationsController } from './operation-evidence-publications.controller';
import { OperationEvidencePublicationService } from './operation-evidence-publication.service';
import { OperationEvidencePublicationReader } from './operation-evidence-publication-reader.service';
import {
  OperationEvidencePublicationQueryDto,
  OperationEvidencePublishDto,
  OperationEvidencePublicationPage,
  OperationEvidencePublished,
} from './dto/operation-evidence-publication.dto';
import { undeclaredResponseKeys } from '../common/validation/response-projection';
import { AuditModule } from './audit.module';
import { artifactDigest } from './api-provider-observability.helper';
import {
  ACTOR,
  LifecycleDb,
} from '../security-ops/security-governed-lifecycle.spec-helper';
import {
  SCHOOL_B,
  seedProfile,
} from '../security-ops/security-ops-fake-db.spec-helper';

const id = (n: number) =>
  `70000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const PRODUCER = id(1);
const OUTSIDER = id(9);
const binding = {
  treeHash: 'a'.repeat(40),
  catalogueDigest: 'b'.repeat(64),
  environment: 'test',
};
const body = {
  id: id(2),
  operation_id: 'school.operation-1',
  link_kind: 'requirement' as const,
  declared_evidence_kinds: [],
  reference: 'requirement-1',
  artifact_digest: artifactDigest(binding)!,
  producer_id: PRODUCER,
  reason_reference: 'collection-1',
  provenance_reference: 'pipeline-run-1',
  effective_from: '2020-01-01T00:00:00Z',
  effective_to: '2100-01-01T00:00:00Z',
};
const request = (userId = ACTOR.userId): ExpressRequest =>
  Object.create(express.request, {
    user: { value: { sub: userId, tenant_id: ACTOR.tenantId } },
  });
const code = (value: string) => ({ response: { code: value } });

function fixture(bound = true) {
  const db = new LifecycleDb();
  seedProfile(db, ACTOR.userId);
  seedProfile(db, PRODUCER);
  seedProfile(db, OUTSIDER, SCHOOL_B);
  const source = {
    isNamedApprover: jest.fn().mockResolvedValue(true),
    currentBinding: () => binding,
    validateEvidence: jest.fn().mockResolvedValue('passed'),
  };
  const collectors = bound ? source : undefined;
  return {
    db,
    source,
    controller: new OperationEvidencePublicationsController(
      asPrisma(db),
      new OperationEvidencePublicationService(asPrisma(db), collectors),
      new OperationEvidencePublicationReader(asPrisma(db), collectors),
    ),
  };
}

describe('feature 55 FR-017 operation evidence publication routes', () => {
  it('publishes under the token actor and returns no digest or scope column', async () => {
    const f = fixture();
    const result = await f.controller.publish(body, request());
    expect(result).toEqual({
      publication: {
        id: id(2),
        result: 'passed',
        collector_id: ACTOR.userId,
        producer_id: PRODUCER,
        supersedes_id: null,
        reason_reference: 'collection-1',
        provenance_reference: 'pipeline-run-1',
        effective_from: new Date(body.effective_from),
        effective_to: new Date(body.effective_to),
      },
      replayed: false,
    });
  });

  it('returns only declared response fields from both routes', async () => {
    const f = fixture();
    expect(
      undeclaredResponseKeys(
        OperationEvidencePublished,
        await f.controller.publish(body, request()),
      ),
    ).toEqual([]);
    expect(
      undeclaredResponseKeys(
        OperationEvidencePublicationPage,
        await f.controller.list({}, request()),
      ),
    ).toEqual([]);
  });

  it('pages only the caller school publications, at most the limit', async () => {
    const f = fixture();
    await f.controller.publish(body, request());
    await f.controller.publish(
      { ...body, id: id(3), link_kind: 'recovery' as const },
      request(),
    );
    f.db.seed('operation_evidence_publications', {
      id: id(4),
      tenant_id: ACTOR.tenantId,
      organization_id: SCHOOL_B,
      result: 'passed',
    });
    const first = await f.controller.list({ limit: 1 }, request());
    expect(first.data.map((row) => row.id)).toEqual([id(2)]);
    expect(first.has_more).toBe(true);
    const rest = await f.controller.list(
      { limit: 1, cursor: first.next_cursor! },
      request(),
    );
    expect(rest.data.map((row) => row.id)).toEqual([id(3)]);
    expect(rest.has_more).toBe(false);
    expect(rest.next_cursor).toBeNull();
    expect(Object.keys(rest.data[0])).not.toContain('request_digest');
    expect(Object.keys(rest.data[0])).not.toContain('tenant_id');
  });

  it('refuses the list to another school collector-less person and leaves a denied fact without a target', async () => {
    const f = fixture();
    f.source.isNamedApprover.mockResolvedValue(false);
    await expect(f.controller.list({}, request())).rejects.toMatchObject(
      code('OPERATION_EVIDENCE_COLLECTOR_REQUIRED'),
    );
    await expect(f.controller.publish(body, request())).rejects.toMatchObject(
      code('OPERATION_EVIDENCE_COLLECTOR_REQUIRED'),
    );
    const facts = f.db.rows('audit_facts');
    expect(facts.map((fact) => fact.catalogue_operation_id)).toEqual([
      'operation_evidence.read',
      'operation_evidence.publish',
    ]);
    for (const fact of facts)
      expect(fact).toMatchObject({
        decision: 'DENIED',
        target_ref: null,
        intent_id: null,
      });
    expect(f.db.rows('operation_evidence_publications')).toEqual([]);
  });

  it('refuses both routes while no collector binding exists', async () => {
    const f = fixture(false);
    await expect(f.controller.publish(body, request())).rejects.toMatchObject(
      code('OPERATION_EVIDENCE_PUBLICATION_NOT_AVAILABLE'),
    );
    await expect(f.controller.list({}, request())).rejects.toMatchObject(
      code('OPERATION_EVIDENCE_PUBLICATION_NOT_AVAILABLE'),
    );
    expect(f.db.writtenTables()).toEqual([]);
  });

  it('reads the page limit from the query string as a number', async () => {
    const query = plainToInstance(OperationEvidencePublicationQueryDto, {
      limit: '7',
    });
    expect(query.limit).toBe(7);
    expect(
      await validate(
        plainToInstance(OperationEvidencePublicationQueryDto, { limit: '101' }),
      ),
    ).not.toEqual([]);
  });

  it('registers the controller and both services in the audit module', () => {
    expect(Reflect.getMetadata('controllers', AuditModule)).toContain(
      OperationEvidencePublicationsController,
    );
    expect(Reflect.getMetadata('providers', AuditModule)).toEqual(
      expect.arrayContaining([
        OperationEvidencePublicationService,
        OperationEvidencePublicationReader,
      ]),
    );
  });

  it.each([
    { id: 'x' },
    { operation_id: 'bad operation' },
    { link_kind: 'unknown' },
    { evidence_kind: 'unknown' },
    { declared_evidence_kinds: ['nope'] },
    { reference: 'https://payload.test' },
    { artifact_digest: 'abc' },
    { producer_id: 'x' },
    { effective_from: 'yesterday' },
    { tenant_id: id(5) },
    { school_id: id(5) },
    { result: 'passed' },
  ])('rejects the body change %j', async (change) => {
    const check = (value: object) =>
      validate(plainToInstance(OperationEvidencePublishDto, value), {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
    expect(await check(body)).toEqual([]);
    expect(await check({ ...body, ...change })).not.toEqual([]);
  });
});
