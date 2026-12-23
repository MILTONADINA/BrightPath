import { HttpException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  MemoryTable,
  asPrisma,
  governedMemory,
} from './governed/testing/governed-memory.spec-helper';
import { GovernedRecords } from './governed/governed-records.service';
import type { PlatformOperatorAuthority } from './governed/governed.ports';
import {
  CompiledOperation,
  CompiledOperationSource,
  OperationCatalogueEntriesService,
} from './governed-operation-catalogue.service';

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
});
