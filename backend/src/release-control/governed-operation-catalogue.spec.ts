import { HttpException, INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import {
  MemoryTable,
  asPrisma,
  governedMemory,
} from './governed/testing/governed-memory.spec-helper';
import {
  governedApp,
  servedInRelease,
} from './governed/testing/governed-http.spec-helper';
import { GovernedRecords } from './governed/governed-records.service';
import type { PlatformOperatorAuthority } from './governed/governed.ports';
import {
  CompiledOperation,
  CompiledOperationSource,
  OperationCatalogueEntriesService,
} from './governed-operation-catalogue.service';
import { OperationCatalogueEntriesController } from './governed-operation-catalogue.controller';

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: () => true,
}));

const DRAFTER = randomUUID();
const APPROVER = randomUUID();
const operators: PlatformOperatorAuthority = {
  isNamedOperator: async (person) => [DRAFTER, APPROVER].includes(person),
};
const compiled: CompiledOperation = {
  operationClass: 'BUSINESS_HTTP',
  artifactMember: 'backend',
  binding: 'GET /api/v1/fixture',
  requirementId: 'BP-FIXTURE-001',
  acceptanceIds: ['BP-FIXTURE-AC-001'],
  scopeKind: 'TENANT',
  dataClass: 'SYNTHETIC',
  effectClass: 'NONE',
  authnClass: 'SESSION',
  dependencies: [],
  gates: [],
  auditPolicy: 'none',
  recoveryPath: 'none',
  digest: 'sha256:fixture-from-the-artifact',
};

function setup(artifact = new Map([['fixture.read', compiled]])) {
  const db = governedMemory({
    release_operation_catalogue: new MemoryTable([
      ['catalogue_operation_id'],
      ['binding'],
    ]),
  });
  const prisma = asPrisma(db);
  const source: CompiledOperationSource = {
    describe: (id) => Promise.resolve(artifact.get(id) ?? null),
  };
  const service = new OperationCatalogueEntriesService(
    prisma,
    new GovernedRecords(prisma),
    operators,
    source,
  );
  return { db, prisma, service, artifact };
}

const body = { catalogueOperationId: 'fixture.read' };

async function code(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    return ((error as HttpException).getResponse() as { code: string }).code;
  }
  return 'NO_REFUSAL';
}

describe('J170 governed operation catalogue entries', () => {
  it('GR-08 publishes the compiled record; a draft writes no entry', async () => {
    const s = setup();
    const draft = await s.service.draft(DRAFTER, randomUUID(), body);
    expect(s.db.release_operation_catalogue.rows).toEqual([]);
    await s.service.publish(APPROVER, randomUUID(), draft.id);
    expect(s.db.release_operation_catalogue.rows).toMatchObject([
      {
        catalogue_operation_id: 'fixture.read',
        binding: compiled.binding,
        requirement_id: compiled.requirementId,
        digest: 'sha256:fixture-from-the-artifact',
      },
    ]);
    expect(await code(s.service.draft(DRAFTER, randomUUID(), body))).toBe(
      'CATALOGUE_ENTRY_IMMUTABLE',
    );
  });

  it('GR-03 a replayed draft answers after its entry is published', async () => {
    const s = setup();
    const intent = randomUUID();
    const first = await s.service.draft(DRAFTER, intent, body);
    await s.service.publish(APPROVER, randomUUID(), first.id);
    expect((await s.service.draft(DRAFTER, intent, body)).id).toBe(first.id);
  });

  it('GR-08 refuses an id the artifact does not hold, and every id by default', async () => {
    const s = setup();
    expect(
      await code(
        s.service.draft(DRAFTER, randomUUID(), {
          catalogueOperationId: 'invented.op',
        }),
      ),
    ).toBe('CATALOGUE_OPERATION_NOT_COMPILED');
    const unbound = new OperationCatalogueEntriesService(
      s.prisma,
      new GovernedRecords(s.prisma),
      operators,
    );
    expect(await code(unbound.draft(DRAFTER, randomUUID(), body))).toBe(
      'CATALOGUE_OPERATION_NOT_COMPILED',
    );
  });

  it('GR-08 refuses a compiled record that carries no digest', async () => {
    const s = setup(new Map([['fixture.read', { ...compiled, digest: '' }]]));
    expect(await code(s.service.draft(DRAFTER, randomUUID(), body))).toBe(
      'CATALOGUE_OPERATION_NOT_COMPILED',
    );
  });

  it('GR-08 refuses a publication when the compiled record changed since the draft', async () => {
    const s = setup();
    const draft = await s.service.draft(DRAFTER, randomUUID(), body);
    s.artifact.set('fixture.read', { ...compiled, authnClass: 'PUBLIC' });
    expect(
      await code(s.service.publish(APPROVER, randomUUID(), draft.id)),
    ).toBe('CATALOGUE_ARTIFACT_CHANGED');
    expect(s.db.release_operation_catalogue.rows).toEqual([]);
  });

  it('GR-AC2 refuses the drafter, an unnamed operator and the default port', async () => {
    const s = setup();
    const draft = await s.service.draft(DRAFTER, randomUUID(), body);
    expect(await code(s.service.publish(DRAFTER, randomUUID(), draft.id))).toBe(
      'GOVERNED_SELF_APPROVAL_REFUSED',
    );
    expect(
      await code(s.service.publish(randomUUID(), randomUUID(), draft.id)),
    ).toBe('GOVERNED_OPERATOR_NOT_NAMED');
    const unbound = new OperationCatalogueEntriesService(
      s.prisma,
      new GovernedRecords(s.prisma),
    );
    expect(await code(unbound.list(DRAFTER, {}))).toBe(
      'GOVERNED_OPERATOR_NOT_NAMED',
    );
    expect((await s.service.list(DRAFTER, {})).items).toHaveLength(1);
  });

  it('GR-AC5 the route takes the id alone and is refused in a release', async () => {
    const s = setup();
    let actor = DRAFTER;
    const app: INestApplication = await governedApp(
      OperationCatalogueEntriesController,
      [{ provide: OperationCatalogueEntriesService, useValue: s.service }],
      () => ({ user: { sub: actor } }),
    );
    const http = () => request(app.getHttpServer());
    const draft = (payload: object) =>
      http()
        .post('/operation-catalogue-entries/drafts')
        .set('Idempotency-Key', randomUUID())
        .send(payload);
    await draft({ ...body, authnClass: 'PUBLIC' }).expect(400);
    await draft({ catalogueOperationId: 'Not An Id' }).expect(400);
    const first = await draft(body).expect(201);
    actor = APPROVER;
    const { id } = first.body as { id: string };
    await http()
      .post(`/operation-catalogue-entries/drafts/${id}/publication`)
      .set('Idempotency-Key', randomUUID())
      .expect(201);
    await http().get('/operation-catalogue-entries?limit=101').expect(400);
    await http().get('/operation-catalogue-entries').expect(200);
    await app.close();
    expect(await servedInRelease(OperationCatalogueEntriesController)).toEqual(
      [],
    );
  });
});
