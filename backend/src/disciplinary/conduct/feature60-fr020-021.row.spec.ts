import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { ConductGateError } from './conduct-errors';
import { UserRole } from '../../auth/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateConductAllegationDto } from '../dto/conduct-allegation.dto';
import { ConductAllegationReadService } from './conduct-allegation-read.service';
import { ConductCaseListService } from './conduct-case-list.service';
import { ConductCaseFactService } from './conduct-case-fact.service';
import { ConductEvidenceCustodyService } from './conduct-evidence-custody.service';
import { ConductHearingReceiptService } from './conduct-hearing-receipt.service';
import { ConductProtectiveMeasureService } from './conduct-protective-measure.service';
import { CreateCaseFactDto } from '../dto/conduct-case-fact.dto';
import { CreateHearingReceiptDto } from '../dto/conduct-hearing-receipt.dto';
import { CreateProtectiveMeasureDto } from '../dto/conduct-protective-measure.dto';
import { RegisterEvidenceDto } from '../dto/conduct-evidence.dto';
import { ConductIntakeService } from './conduct-intake.service';
import {
  hashedCaseReference,
  requirePurposeGrant,
} from './conduct-purpose-access.helper';

const TENANT = '00000000-0000-4000-8000-000000000001';
const PRINCIPAL = '00000000-0000-4000-8000-000000000002';
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const STUDENT = '22222222-2222-4222-8222-222222222222';
const INTENT = '44444444-4444-4444-8444-444444444444';

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof ConductGateError ? error.code : undefined;
  }
  return undefined;
}

const intakeBody = {
  intent_id: INTENT,
  student_id: STUDENT,
  incident_type: 'fighting',
  severity: 'major',
  narrative: 'Learner pushed a peer.',
  occurred_at: '2026-11-09T13:15:00+02:00',
  reported_at: '2026-11-09T15:00:00Z',
  school_time_zone: 'Africa/Nairobi',
  vocabulary_version: 'v1',
  policy_version: 'p1',
  reporter_contact_permitted: true,
  immediate_danger: false,
};

/** In-memory store whose transaction discards every write when the callback throws. */
function transactionalStore(failAudit: boolean) {
  const committed: string[] = [];
  const allegations: Record<string, unknown>[] = [];
  const makeTx = (pending: string[]) => ({
    behavior_incidents: {
      create: jest.fn(async () => {
        pending.push('incident');
        return { id: 'inc-1' };
      }),
    },
    conduct_allegations: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        pending.push('allegation');
        return {
          id: 'al-1',
          learner_status: data.learner_status,
          triage_status: data.triage_status,
          request_digest: data.request_digest,
          ...data,
        };
      }),
    },
    ...auditFactsFake(),
    audit_logs: {
      create: jest.fn(async () => {
        if (failAudit) throw new Error('audit store down');
        pending.push('audit');
        return {};
      }),
    },
  });
  const prisma = {
    students: {
      findFirst: jest.fn().mockResolvedValue({
        id: STUDENT,
        organization_id: SCHOOL_A,
      }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: SCHOOL_A }]),
    },
    conduct_allegations: {
      findFirst: jest.fn(async () => (allegations[0] as never) ?? null),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
      const pending: string[] = [];
      const tx = makeTx(pending);
      const result = await fn(tx);
      committed.push(...pending);
      allegations.push(result as Record<string, unknown>);
      return result;
    }),
  };
  return { prisma, committed };
}

describe('feature 60 FR-020 / FR-021 row proofs', () => {
  it('BP-BLUEPRINT-0734-001 FR-020 (intake, list and denial log only; the other ids are proved in the per-service tests below): validated DTO refuses tenant, status and finding; reads predicate tenant and school leaf; replay is idempotent; the audit row commits atomically; denials log no protected identifier', async () => {
    // 1. DTO whitelist refuses authority, status and finding fields.
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const run = (b: Record<string, unknown>) =>
      pipe.transform(b, { type: 'body', metatype: CreateConductAllegationDto });
    await expect(run(intakeBody)).resolves.toBeDefined();
    for (const field of ['tenant_id', 'status', 'finding']) {
      await expect(run({ ...intakeBody, [field]: 'x' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    }

    // 2. Write path: tenant-scoped student lookup, atomic audit, idempotent replay.
    const dto = Object.assign(new CreateConductAllegationDto(), intakeBody);
    const ok = transactionalStore(false);
    const service = new ConductIntakeService(
      ok.prisma as unknown as PrismaService,
    );
    const first = await service.recordAllegation(TENANT, PRINCIPAL, dto);
    expect(first.replayed).toBe(false);
    expect(first.learner_status).toBe('allegation');
    expect(ok.committed).toEqual(['incident', 'allegation', 'audit']);
    expect(ok.prisma.students.findFirst.mock.calls[0][0].where).toMatchObject({
      id: STUDENT,
      tenant_id: TENANT,
      deleted_at: null,
    });
    const replay = await service.recordAllegation(TENANT, PRINCIPAL, dto);
    expect(replay).toMatchObject({
      allegation_id: first.allegation_id,
      replayed: true,
    });
    expect(ok.prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(
      ok.prisma.conduct_allegations.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      intent_id: INTENT,
    });
    await expect(
      service.recordAllegation(
        TENANT,
        PRINCIPAL,
        Object.assign(new CreateConductAllegationDto(), {
          ...intakeBody,
          narrative: 'A different story',
        }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(ok.committed).toHaveLength(3);

    // 3. An audit failure leaves no incident or allegation behind.
    const broken = transactionalStore(true);
    await expect(
      new ConductIntakeService(
        broken.prisma as unknown as PrismaService,
      ).recordAllegation(TENANT, PRINCIPAL, dto),
    ).rejects.toThrow('audit store down');
    expect(broken.committed).toEqual([]);

    // 4. A foreign-tenant learner is a 404 and writes nothing.
    const foreign = transactionalStore(false);
    foreign.prisma.students.findFirst.mockResolvedValue(null as never);
    await expect(
      new ConductIntakeService(
        foreign.prisma as unknown as PrismaService,
      ).recordAllegation(TENANT, PRINCIPAL, dto),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(foreign.prisma.$transaction).not.toHaveBeenCalled();

    // 5. Lists cap at 100 and predicate tenant plus granted school leaf.
    const listPrisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { role: UserRole.ADMIN, organization_id: SCHOOL_A },
          ]),
      },
      conduct_purpose_grants: {
        findMany: jest.fn().mockResolvedValue([
          {
            partition: 'allegation',
            principal_id: PRINCIPAL,
            tenant_id: TENANT,
            organization_id: SCHOOL_A,
            expires_at: null,
          },
        ]),
      },
      behavior_incidents: { findMany: jest.fn().mockResolvedValue([]) },
    };
    await new ConductCaseListService(
      listPrisma as unknown as PrismaService,
    ).listCases(
      TENANT,
      PRINCIPAL,
      { limit: 5000 },
      new Date('2026-11-12T08:00:00Z'),
    );
    const args = listPrisma.behavior_incidents.findMany.mock.calls[0][0];
    expect(args.take).toBe(101);
    expect(args.where).toMatchObject({
      tenant_id: TENANT,
      students: { tenant_id: TENANT, organization_id: { in: [SCHOOL_A] } },
    });

    // 6. Denial log carries the class and a hashed reference, never the case id.
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const caseId = 'case-id-visible-check';
    expect(() =>
      requirePurposeGrant(
        { granted: [], denied: ['witness'] } as never,
        'witness' as never,
        'conduct.read',
        caseId,
      ),
    ).toThrow(ForbiddenException);
    const logged = String(warn.mock.calls[0][0]);
    warn.mockRestore();
    expect(logged).toContain('PURPOSE_NOT_GRANTED');
    expect(logged).toContain(hashedCaseReference(caseId));
    expect(logged).not.toContain(caseId);
  });

  /**
   * FR-020 per-service proofs for the mutation services that carry
   * BP-BLUEPRINT-0735-001 (protective measure), 0736 (versioned case fact),
   * 0738 (evidence custody) and 0739 (hearing receipt). The other mutation
   * services are NOT proved here; their ids are covered only where their own
   * specs say so.
   */
  const NOW = new Date('2026-11-10T08:00:00Z');
  const HEARING = '55555555-5555-4555-8555-555555555555';
  const INCIDENT = '66666666-6666-4666-8666-666666666666';
  const DIGEST = 'a'.repeat(64);

  function mutationStore(failAudit: boolean) {
    const committed: string[] = [];
    const reads: { model: string; where: Record<string, unknown> }[] = [];
    const writes: { model: string; data: Record<string, unknown> }[] = [];
    const read = (model: string, value: unknown) =>
      jest.fn(async (args: { where: Record<string, unknown> }) => {
        reads.push({ model, where: args.where });
        return value;
      });
    const create = (
      pending: string[],
      model: string,
      row: Record<string, unknown>,
    ) =>
      jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        pending.push(model);
        writes.push({ model, data });
        return { ...row };
      });
    const makeTx = (pending: string[]) => ({
      conduct_protective_measures: {
        create: create(pending, 'measure', {
          id: 'pm-1',
          action: 'monitoring',
          safety_authority_id: PRINCIPAL,
          created_at: NOW,
          review_by: new Date('2026-11-10T20:00:00Z'),
          expires_at: new Date('2026-11-11T08:00:00Z'),
        }),
      },
      conduct_hearing_receipts: {
        create: create(pending, 'receipt', {
          id: 'rc-1',
          receipt_kind: 'notice_delivered',
        }),
      },
      conduct_evidence_items: {
        create: create(pending, 'evidence', {
          id: 'ev-1',
          reference_type: 'document',
          object_digest: DIGEST,
        }),
      },
      conduct_custody_events: {
        create: create(pending, 'custody', {
          seq: 1,
          kind: 'ingested',
          object_digest: DIGEST,
          custodian_id: PRINCIPAL,
          created_at: NOW,
        }),
      },
      conduct_case_facts: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: create(pending, 'fact', {
          id: 'cf-1',
          fact_kind: 'protective_measure',
          fact_version: 1,
          request_digest: 'x',
        }),
      },
      ...auditFactsFake(),
      audit_logs: {
        create: jest.fn(async () => {
          if (failAudit) throw new Error('audit store down');
          pending.push('audit');
          return {};
        }),
      },
    });
    const prisma = {
      user_roles: {
        findMany: read('user_roles', [
          { role: UserRole.ADMIN, organization_id: SCHOOL_A },
        ]),
      },
      conduct_safety_assignments: {
        findFirst: read('safety', { id: 'sa-1' }),
      },
      behavior_incidents: {
        findFirst: read('incident', { student_id: STUDENT }),
      },
      students: {
        findFirst: read('student', {
          id: STUDENT,
          organization_id: SCHOOL_A,
        }),
      },
      disciplinary_hearings: {
        findFirst: read('hearing', { incident_id: INCIDENT, is_final: false }),
      },
      conduct_protective_measures: { findFirst: read('measure', null) },
      conduct_hearing_receipts: { findFirst: read('receipt', null) },
      conduct_evidence_items: { findFirst: read('evidence', null) },
      conduct_case_facts: { findFirst: read('fact', null) },
      $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
        const pending: string[] = [];
        const result = await fn(makeTx(pending));
        committed.push(...pending);
        return result;
      }),
    };
    return {
      prisma: prisma as unknown as PrismaService,
      committed,
      reads,
      writes,
    };
  }

  const cases: {
    id: string;
    name: string;
    created: string;
    run: (p: PrismaService) => Promise<unknown>;
  }[] = [
    {
      id: 'BP-BLUEPRINT-0735-001',
      name: 'protective measure',
      created: 'measure',
      run: (p) =>
        new ConductProtectiveMeasureService(p).record(
          TENANT,
          PRINCIPAL,
          INCIDENT,
          Object.assign(new CreateProtectiveMeasureDto(), {
            intent_id: INTENT,
            action: 'monitoring',
            reason_code: 'R1',
            review_by: '2026-11-10T20:00:00Z',
            expires_at: '2026-11-11T08:00:00Z',
          }),
          NOW,
        ),
    },
    {
      id: 'BP-BLUEPRINT-0736-001',
      name: 'versioned case fact',
      created: 'fact',
      run: (p) =>
        new ConductCaseFactService(p).recordFact(
          TENANT,
          PRINCIPAL,
          INCIDENT,
          Object.assign(new CreateCaseFactDto(), {
            intent_id: INTENT,
            fact_kind: 'protective_measure',
            reason_code: 'safety_interim',
          }),
        ),
    },
    {
      id: 'BP-BLUEPRINT-0738-001',
      name: 'evidence custody',
      created: 'evidence',
      run: (p) =>
        new ConductEvidenceCustodyService(p).register(
          TENANT,
          PRINCIPAL,
          INCIDENT,
          Object.assign(new RegisterEvidenceDto(), {
            intent_id: INTENT,
            reference_type: 'document',
            object_digest: DIGEST,
          }),
          NOW,
        ),
    },
    {
      id: 'BP-BLUEPRINT-0739-001',
      name: 'hearing receipt',
      created: 'receipt',
      run: (p) =>
        new ConductHearingReceiptService(p).recordReceipt(
          TENANT,
          PRINCIPAL,
          HEARING,
          Object.assign(new CreateHearingReceiptDto(), {
            intent_id: INTENT,
            receipt_kind: 'notice_delivered',
            accessible: true,
            delivered_on: '2026-11-12',
          }),
        ),
    },
  ];

  for (const c of cases) {
    it(`${c.id} FR-020 ${c.name}: a failing audit write commits nothing, and every read and write predicates tenant_id`, async () => {
      const broken = mutationStore(true);
      await expect(c.run(broken.prisma)).rejects.toThrow('audit store down');
      expect(broken.committed).toEqual([]);

      const ok = mutationStore(false);
      await c.run(ok.prisma);
      expect(ok.committed).toContain(c.created);
      expect(ok.committed[ok.committed.length - 1]).toBe('audit');
      expect(ok.reads.length).toBeGreaterThan(0);
      for (const r of ok.reads) {
        expect([r.model, r.where.tenant_id]).toEqual([r.model, TENANT]);
      }
      const primary = ok.writes.find((w) => w.model === c.created);
      expect(primary?.data.tenant_id).toBe(TENANT);
    });
  }
  const prismaFor = (grants: object[]) => ({
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: SCHOOL_A }]),
    },
    conduct_allegations: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'a1',
        student_id: 's1',
        organization_id: SCHOOL_A,
        learner_status: 'allegation',
        narrative: 'SECRET-NARRATIVE',
        reporter_user_id: 'REPORTER-ID',
      }),
    },
    students: { findFirst: jest.fn().mockResolvedValue({ id: 's1' }) },
    conduct_purpose_grants: { findMany: jest.fn().mockResolvedValue(grants) },
  });
  const grantFor = (partition: string) => ({
    partition,
    principal_id: PRINCIPAL,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    expires_at: null,
  });
  const readWith = (grants: object[]) =>
    new ConductAllegationReadService(
      prismaFor(grants) as unknown as PrismaService,
    ).readAllegation(TENANT, PRINCIPAL, 'a1');

  it('BP-BLUEPRINT-0734-001 FR-021 read minimum disclosure: no grant discloses only id and status; the allegation grant discloses narrative and reporter; a witness-only grant never returns the narrative', async () => {
    const none = await readWith([]);
    expect(none.view).toEqual({
      allegationId: 'a1',
      learnerStatus: 'allegation',
    });
    expect(JSON.stringify(none.view)).not.toMatch(
      /SECRET-NARRATIVE|REPORTER-ID/,
    );

    const granted = await readWith([grantFor('allegation')]);
    expect(granted.granted_partitions).toEqual(['allegation']);
    expect(granted.view).toEqual({
      allegationId: 'a1',
      learnerStatus: 'allegation',
      narrative: 'SECRET-NARRATIVE',
      reporterUserId: 'REPORTER-ID',
    });

    const witness = await readWith([grantFor('witness')]);
    expect(witness.granted_partitions).toEqual(['witness']);
    expect(witness.view).toEqual({
      allegationId: 'a1',
      learnerStatus: 'allegation',
      witnessNames: [],
    });
    expect(JSON.stringify(witness.view)).not.toMatch(
      /SECRET-NARRATIVE|REPORTER-ID/,
    );

    // Every other single grant leaves the allegation partition absent too.
    for (const other of [
      'protected_evidence',
      'safeguarding',
      'appeal',
      'outcome',
    ]) {
      const view = (await readWith([grantFor(other)])).view;
      expect(view).not.toHaveProperty('narrative');
      expect(view).not.toHaveProperty('reporterUserId');
    }
  });

  it('BP-BLUEPRINT-0734-001 FR-021 no export or analytics feed: conduct tables are reached by nothing outside the disciplinary module and the export projection always refuses', async () => {
    const srcRoot = join(__dirname, '..', '..');
    const files = (readdirSync(srcRoot, { recursive: true }) as string[])
      .map((f) => f.split('\\').join('/'))
      .filter(
        (f) =>
          f.endsWith('.ts') &&
          !f.endsWith('.spec.ts') &&
          !f.startsWith('disciplinary/'),
      );
    // Any way of reaching a conduct table: accessor, bracket access, raw SQL,
    // an import of the conduct module, or either disclosure projection.
    const reach =
      /\.conduct_[a-z_]+\b|\[\s*['"]conduct_[a-z_]+['"]\s*\]|\b(from|join|into|update)\s+(public\.)?"?conduct_[a-z_]+|disciplinary\/conduct\/|conduct-disclosure|projectConduct/i;
    for (const sample of [
      'this.prisma.conduct_allegations.findMany()',
      "prisma['conduct_allegations']",
      'SELECT * FROM public.conduct_allegations',
      "import x from '../disciplinary/conduct/conduct-aggregate.service'",
      'projectConductForReader(r, [])',
    ]) {
      expect(reach.test(sample)).toBe(true);
    }
    // Registries that only name conduct modules in strings; neither reads data.
    const registries = [
      'common/errors/error-codes.ts',
      'common/validation/authority-field-denylist.ts',
      // The catalogued conduct authority reads (FR-023, FR-024): route strings.
      'release-catalogue/release-catalogue.entries.ts',
      'release-catalogue/release-list-cites-registered-rows.repo-contract.test.ts',
    ];
    const reaching = files.filter(
      (f) =>
        !registries.includes(f) &&
        reach.test(readFileSync(join(srcRoot, f), 'utf8')),
    );
    expect(reaching).toEqual([]);

    const { projectConductForExport } =
      await import('./conduct-disclosure.policy');
    for (const record of [
      { allegationId: 'a1' },
      { allegationId: 'a2', narrative: 'n', reporterUserId: 'r' },
    ]) {
      expect(codeOf(() => projectConductForExport(record as never))).toBe(
        'EXPORT_DENIED',
      );
    }
  });

  it('BP-BLUEPRINT-0734-001 FR-021 dangerousness label: conduct combined with counseling, health or transport never forms a label, alone or together', async () => {
    const { assertNoDangerousnessLabel } =
      await import('./conduct-disclosure.policy');
    expect(codeOf(() => assertNoDangerousnessLabel(['conduct']))).toBe(
      'DANGEROUSNESS_LABEL_DENIED',
    );
    for (const other of ['counseling', 'health', 'transport'] as const) {
      expect(codeOf(() => assertNoDangerousnessLabel(['conduct', other]))).toBe(
        'DANGEROUSNESS_LABEL_DENIED',
      );
    }
    expect(
      codeOf(() =>
        assertNoDangerousnessLabel([
          'conduct',
          'counseling',
          'health',
          'transport',
        ]),
      ),
    ).toBe('DANGEROUSNESS_LABEL_DENIED');
  });
});
