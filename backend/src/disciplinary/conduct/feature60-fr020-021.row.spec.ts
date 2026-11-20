import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { readFileSync } from 'fs';
import { join } from 'path';
import { UserRole } from '../../auth/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateConductAllegationDto } from '../dto/conduct-allegation.dto';
import { ConductAllegationReadService } from './conduct-allegation-read.service';
import { ConductCaseListService } from './conduct-case-list.service';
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
  it('BP-BLUEPRINT-0734-001 FR-020: validated DTO refuses tenant, status and finding; reads predicate tenant and school leaf; replay is idempotent; the audit row commits atomically; denials log no protected identifier', async () => {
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

    // 7. Every conduct mutation service writes its audit row in a transaction.
    const mutating = [
      'allegation-decision',
      'appeal-decision',
      'appeal',
      'case-fact',
      'conflict-check',
      'evidence-chain',
      'evidence-custody',
      'hearing-receipt',
      'intake',
      'investigation',
      'legal-hold',
      'measure-review',
      'outcome-obligation',
      'protective-measure',
      'restoration',
    ];
    for (const name of mutating) {
      const src = readFileSync(
        join(__dirname, `conduct-${name}.service.ts`),
        'utf8',
      );
      expect([name, src.includes('$transaction')]).toEqual([name, true]);
      expect([name, src.includes('audit_logs.create')]).toEqual([name, true]);
      expect([name, /tenant_id/.test(src)]).toEqual([name, true]);
    }
  });

  it('BP-BLUEPRINT-0734-001 FR-021: ungranted partitions never appear in a read, no export or analytics feed carries conduct data, and conduct plus counseling, health or transport never forms a dangerousness label', async () => {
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
    const none = await new ConductAllegationReadService(
      prismaFor([]) as unknown as PrismaService,
    ).readAllegation(TENANT, PRINCIPAL, 'a1');
    expect(Object.keys(none.view).sort()).toEqual([
      'allegationId',
      'learnerStatus',
    ]);
    expect(JSON.stringify(none.view)).not.toMatch(
      /SECRET-NARRATIVE|REPORTER-ID/,
    );
    const granted = await new ConductAllegationReadService(
      prismaFor([
        {
          partition: 'allegation',
          principal_id: PRINCIPAL,
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          expires_at: null,
        },
      ]) as unknown as PrismaService,
    ).readAllegation(TENANT, PRINCIPAL, 'a1');
    expect(granted.granted_partitions).toEqual(['allegation']);
    expect(granted.view).not.toHaveProperty('safeguardingNote');

    const { readdirSync } = await import('fs');
    const srcRoot = join(__dirname, '..', '..');
    const files = (readdirSync(srcRoot, { recursive: true }) as string[])
      .map((f) => f.split('\\').join('/'))
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'));
    const touching = (re: RegExp) =>
      files.filter((f) => re.test(readFileSync(join(srcRoot, f), 'utf8')));
    expect(
      touching(/conduct_allegations|conduct-disclosure/).filter(
        (f) => !f.startsWith('disciplinary/'),
      ),
    ).toEqual([]);
    expect(touching(/projectConductForExport/)).toEqual([
      'disciplinary/conduct/conduct-disclosure.policy.ts',
    ]);
    const { assertNoDangerousnessLabel, projectConductForExport } =
      await import('./conduct-disclosure.policy');
    expect(() =>
      projectConductForExport({ allegationId: 'a1' } as never),
    ).toThrow();
    for (const other of ['counseling', 'health', 'transport'] as const) {
      expect(() => assertNoDangerousnessLabel(['conduct', other])).toThrow();
    }
  });
});
