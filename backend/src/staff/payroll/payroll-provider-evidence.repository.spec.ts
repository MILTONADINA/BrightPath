import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import {
  PAYROLL_SANDBOX_EVIDENCE_KEY,
  sandboxEvidenceSignature,
} from './payroll-evidence';
import { buildProviderEvidenceRow } from './payroll-provider-evidence';
import { PayrollProviderEvidenceRepository } from './payroll-provider-evidence.repository';
import { memoryPrismaForEvidence } from './payroll-test-fixture';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const OTHER_TENANT = '00000000-0000-4000-8000-0000000000a2';
const SCHOOL = '11111111-1111-4111-8111-111111111111';
const RUN = '33333333-3333-4333-8333-333333333333';
const SIGNER = 'sandbox-test-key';
const ENV = { [PAYROLL_SANDBOX_EVIDENCE_KEY]: SIGNER };

/** A verified row exactly as the sandbox adapter builds it. */
function rowFor(id: string, amount = '1000.00') {
  const statement = {
    batchId: `SETTLEMENT|${id}|${RUN}:emp-1|${amount}|ZAR`,
    evidenceRef: `bank-${id}`,
    environment: 'SANDBOX' as const,
    signature: '',
  };
  statement.signature = sandboxEvidenceSignature(SIGNER, statement);
  return buildProviderEvidenceRow(
    {
      id,
      instructionId: `${RUN}:emp-1`,
      employeeId: 'emp-1',
      kind: 'SETTLEMENT',
      amount,
      currency: 'ZAR',
      statement,
    },
    ENV,
  );
}

async function repositoryOn(db: ReturnType<typeof memoryPrismaForEvidence>) {
  const module = await Test.createTestingModule({
    providers: [
      PayrollProviderEvidenceRepository,
      { provide: PrismaService, useValue: db },
    ],
  }).compile();
  return module.get(PayrollProviderEvidenceRepository);
}

describe('payroll provider evidence is durable, scoped and append-only (FR-008, FR-017, FR-018)', () => {
  const scope = { tenantId: TENANT, schoolId: SCHOOL, runId: RUN };

  it('FR-018: an evidence row survives a restart and is read back unchanged from the durable table', async () => {
    const db = memoryPrismaForEvidence();
    const before = await repositoryOn(db);
    expect(await before.insert(scope, rowFor('pev-restart'))).toBe('INSERTED');

    // A new process (new module, new repository) reads the same durable table.
    const after = await repositoryOn(db);
    const readBack = await after.find(scope, 'pev-restart');
    expect(readBack).toMatchObject({
      id: 'pev-restart',
      instructionId: `${RUN}:emp-1`,
      kind: 'SETTLEMENT',
      amount: '1000.00',
      currency: 'ZAR',
      evidence: {
        authenticated: true,
        environment: 'SANDBOX',
        evidenceRef: 'bank-pev-restart',
      },
    });
  });

  it('FR-017: every read carries the tenant, school and run predicates and never returns another scope', async () => {
    const db = memoryPrismaForEvidence();
    const repo = await repositoryOn(db);
    await repo.insert(scope, rowFor('pev-scope'));
    const spy = jest.spyOn(db.payroll_provider_evidence, 'findFirst');

    expect(await repo.find(scope, 'pev-scope')).not.toBeNull();
    expect(spy).toHaveBeenLastCalledWith({
      where: {
        tenant_id: TENANT,
        school_id: SCHOOL,
        run_id: RUN,
        evidence_id: 'pev-scope',
      },
    });
    expect(
      await repo.find({ ...scope, tenantId: OTHER_TENANT }, 'pev-scope'),
    ).toBeNull();
    expect(
      await repo.find({ ...scope, schoolId: OTHER_TENANT }, 'pev-scope'),
    ).toBeNull();
    expect(
      await repo.find({ ...scope, runId: OTHER_TENANT }, 'pev-scope'),
    ).toBeNull();
  });

  it('FR-008: a reused evidence id is reported as reused and never overwrites the first row', async () => {
    const db = memoryPrismaForEvidence();
    const repo = await repositoryOn(db);
    expect(await repo.insert(scope, rowFor('pev-reuse', '1000.00'))).toBe(
      'INSERTED',
    );
    expect(await repo.insert(scope, rowFor('pev-reuse', '1.00'))).toBe(
      'payroll.provider_evidence_id_reused',
    );
    expect((await repo.find(scope, 'pev-reuse'))?.amount).toBe('1000.00');
  });
});
