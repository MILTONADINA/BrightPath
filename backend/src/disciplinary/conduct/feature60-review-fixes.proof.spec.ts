import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateDecisionSupportDto } from '../dto/conduct-decision-support.dto';
import { ConductAllegationReadService } from './conduct-allegation-read.service';
import { ConductDecisionSupportService } from './conduct-decision-support.service';
import { loadIncidentInActorSchool } from './conduct-case-scope.helper';
import { DISCIPLINE_READ_ROLES } from '../disciplinary-access';

const TENANT = '00000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '00000000-0000-4000-8000-000000000009';
const PRINCIPAL = '00000000-0000-4000-8000-000000000002';
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '00000000-0000-4000-8000-00000000000b';
const INCIDENT = '00000000-0000-4000-8000-0000000000c1';

type Roles = { role: string; organization_id: string | null }[];

function incidentPrisma(roles: Roles, studentSchool: string | null) {
  return {
    user_roles: { findMany: jest.fn().mockResolvedValue(roles) },
    behavior_incidents: {
      findFirst: jest.fn(async ({ where }: { where: { tenant_id: string } }) =>
        where.tenant_id === TENANT ? { student_id: 's1' } : null,
      ),
    },
    students: {
      findFirst: jest.fn(async () =>
        studentSchool ? { organization_id: studentSchool } : null,
      ),
    },
  };
}

const asPrisma = (p: unknown) => p as PrismaService;

describe('feature 60 review fixes: FR-016 decision support (service level)', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const run = (b: Record<string, unknown>) =>
    pipe.transform(b, { type: 'body', metatype: CreateDecisionSupportDto });

  it('BP-BLUEPRINT-0745-001 FR-016: safeguarding and disability labels are refused as decision-support sources at the DTO, and an entitled reviewer gets a proposal that decides nothing', async () => {
    for (const label of [
      'safeguarding_label',
      'disability_label',
      'disability_status',
      'dangerousness_label',
      'risk_score',
    ]) {
      await expect(
        run({ explanation: 'why', source_fields: [label] }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    const dto = await run({
      explanation: 'Repeat incident type',
      source_fields: ['incident_type'],
    });
    const prisma = incidentPrisma(
      [{ role: 'admin', organization_id: SCHOOL_A }],
      SCHOOL_A,
    );
    const service = new ConductDecisionSupportService(asPrisma(prisma));
    const proposal = await service.propose(
      TENANT,
      PRINCIPAL,
      INCIDENT,
      dto as CreateDecisionSupportDto,
    );
    expect(proposal).toMatchObject({
      decides: false,
      automatic: false,
      sourceFields: ['incident_type'],
      visibleTo: 'entitled_reviewers',
    });
    // Nothing is persisted: the stub exposes read methods only.
    expect(Object.keys(prisma).sort()).toEqual([
      'behavior_incidents',
      'students',
      'user_roles',
    ]);
  });

  it('BP-BLUEPRINT-0745-001 FR-016 entitlement: an actor with no authority in the incident school, or no discipline role, never receives a proposal', async () => {
    const otherSchool = new ConductDecisionSupportService(
      asPrisma(
        incidentPrisma(
          [{ role: 'admin', organization_id: SCHOOL_B }],
          SCHOOL_A,
        ),
      ),
    );
    const dto = {
      explanation: 'why',
      source_fields: ['incident_type'],
    } as CreateDecisionSupportDto;
    await expect(
      otherSchool.propose(TENANT, PRINCIPAL, INCIDENT, dto),
    ).rejects.toBeInstanceOf(NotFoundException);
    const noRole = new ConductDecisionSupportService(
      asPrisma(
        incidentPrisma(
          [{ role: 'student', organization_id: SCHOOL_A }],
          SCHOOL_A,
        ),
      ),
    );
    await expect(
      noRole.propose(TENANT, PRINCIPAL, INCIDENT, dto),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('feature 60 review fixes: FR-019 matrix gaps (stale role, direct object, cross-school)', () => {
  it('BP-BLUEPRINT-0748-001 FR-019 stale role: authority is re-read from user_roles on every call, so a revoked role is refused on the next request', async () => {
    const prisma = incidentPrisma(
      [{ role: 'admin', organization_id: SCHOOL_A }],
      SCHOOL_A,
    );
    await expect(
      loadIncidentInActorSchool(
        prisma as never,
        TENANT,
        PRINCIPAL,
        INCIDENT,
        DISCIPLINE_READ_ROLES,
      ),
    ).resolves.toEqual({ organization_id: SCHOOL_A });
    prisma.user_roles.findMany.mockResolvedValue([]);
    await expect(
      loadIncidentInActorSchool(
        prisma as never,
        TENANT,
        PRINCIPAL,
        INCIDENT,
        DISCIPLINE_READ_ROLES,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user_roles.findMany).toHaveBeenCalledTimes(2);
    expect(prisma.user_roles.findMany.mock.calls[1][0].where).toEqual({
      user_id: PRINCIPAL,
      tenant_id: TENANT,
    });
  });

  it('BP-BLUEPRINT-0748-001 FR-019 direct-object and cross-school: a foreign-tenant incident id and a foreign-school incident are the identical 404', async () => {
    const foreignTenant = incidentPrisma(
      [{ role: 'admin', organization_id: SCHOOL_A }],
      SCHOOL_A,
    );
    const a = loadIncidentInActorSchool(
      foreignTenant as never,
      OTHER_TENANT,
      PRINCIPAL,
      INCIDENT,
      DISCIPLINE_READ_ROLES,
    );
    await expect(a).rejects.toThrow('Incident not found');
    expect(foreignTenant.students.findFirst).not.toHaveBeenCalled();
    const foreignSchool = incidentPrisma(
      [{ role: 'admin', organization_id: SCHOOL_A }],
      SCHOOL_B,
    );
    await expect(
      loadIncidentInActorSchool(
        foreignSchool as never,
        TENANT,
        PRINCIPAL,
        INCIDENT,
        DISCIPLINE_READ_ROLES,
      ),
    ).rejects.toThrow('Incident not found');
  });
});

function allegationPrisma(grants: object[]) {
  return {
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
  };
}

describe('feature 60 review fixes: FR-021 read service and export/analytics path', () => {
  it('FR-021 service read: ungranted partitions are absent from the serialized view, and a single grant discloses only its own partition', async () => {
    const none = await new ConductAllegationReadService(
      asPrisma(allegationPrisma([])),
    ).readAllegation(TENANT, PRINCIPAL, 'a1');
    const noneJson = JSON.stringify(none.view);
    expect(noneJson).not.toContain('SECRET-NARRATIVE');
    expect(noneJson).not.toContain('REPORTER-ID');
    expect(Object.keys(none.view).sort()).toEqual([
      'allegationId',
      'learnerStatus',
    ]);
    expect(none.granted_partitions).toEqual([]);
    const grant = {
      partition: 'allegation',
      principal_id: PRINCIPAL,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      expires_at: null,
    };
    const one = await new ConductAllegationReadService(
      asPrisma(allegationPrisma([grant])),
    ).readAllegation(TENANT, PRINCIPAL, 'a1');
    expect(one.granted_partitions).toEqual(['allegation']);
    expect(one.denied_partitions).not.toContain('allegation');
    expect(one.view).not.toHaveProperty('safeguardingNote');
    expect(one.view).not.toHaveProperty('outcomeSummary');
    expect(one.view).not.toHaveProperty('appealSummary');
  });

  it('FR-021 no analytics or export feed: no source file outside the disciplinary module touches conduct tables or the disclosure policy, and projectConductForExport has no caller', () => {
    const srcRoot = join(__dirname, '..', '..');
    const files = (readdirSync(srcRoot, { recursive: true }) as string[])
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'))
      .map((f) => f.split('\\').join('/'));
    expect(files.length).toBeGreaterThan(100);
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
  });
});
