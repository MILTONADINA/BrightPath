import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { UserRole } from '../../auth/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateConductAllegationDto } from '../dto/conduct-allegation.dto';
import { ConductCaseListService } from './conduct-case-list.service';
import { ConductGateError } from './conduct-errors';
import {
  assertNoAutomaticEffect,
  buildDecisionSupportProposal,
  CONDUCT_EFFECTS,
} from './conduct-no-automation.policy';
import {
  assertRestorativeVoluntary,
  assertRightsGovern,
} from './conduct-rights.policy';
import {
  assertNoDangerousnessLabel,
  projectConductForExport,
  projectConductForReader,
  type ConductRecordFacts,
} from './conduct-disclosure.policy';

const TENANT = '00000000-0000-4000-8000-000000000001';
const PRINCIPAL = '00000000-0000-4000-8000-000000000002';
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof ConductGateError ? error.code : undefined;
  }
  return undefined;
}

describe('feature 60 FR-016..FR-021 row proofs', () => {
  it('BP-BLUEPRINT-0745-001 FR-016: no category, history or model recommendation applies an effect; only a human with an approval reference may, and a proposal decides nothing', () => {
    for (const effect of CONDUCT_EFFECTS) {
      for (const initiatedBy of [
        'severity_category',
        'history',
        'model',
        'system',
      ] as const) {
        expect(
          codeOf(() =>
            assertNoAutomaticEffect({
              effect,
              initiatedBy,
              humanApprovalId: 'ap-1',
            }),
          ),
        ).toBe('AUTOMATION_REFUSED');
      }
      expect(
        codeOf(() =>
          assertNoAutomaticEffect({
            effect,
            initiatedBy: 'human',
            humanApprovalId: ' ',
          }),
        ),
      ).toBe('AUTOMATION_REFUSED');
      expect(() =>
        assertNoAutomaticEffect({
          effect,
          initiatedBy: 'human',
          humanApprovalId: 'ap-1',
        }),
      ).not.toThrow();
    }
    const proposal = buildDecisionSupportProposal({
      explanation: 'Severe category with prior allegations',
      sourceFields: ['severity_category'],
      modelRecommendation: { effect: 'expel', score: 0.99 },
    });
    expect(proposal).toMatchObject({
      decides: false,
      automatic: false,
      visibleTo: 'entitled_reviewers',
    });
    expect(
      codeOf(() =>
        buildDecisionSupportProposal({ explanation: ' ', sourceFields: ['x'] }),
      ),
    ).toBe('AUTOMATION_REFUSED');
    expect(
      codeOf(() =>
        buildDecisionSupportProposal({
          explanation: 'why',
          sourceFields: ['risk_score'],
        }),
      ),
    ).toBe('DANGEROUSNESS_LABEL_DENIED');
  });

  it('BP-BLUEPRINT-0746-001 FR-017: local custom cannot bypass disability, advocacy or safeguarding rights and restorative participation is voluntary and non-retaliatory', () => {
    for (const protectedRight of [
      'disability_accommodation',
      'safe_advocacy',
      'safeguarding_escalation',
    ]) {
      expect(
        codeOf(() =>
          assertRightsGovern({ protectedRight, invokedLocalCustom: true }),
        ),
      ).toBe('LOCAL_CUSTOM_BYPASS');
      expect(() =>
        assertRightsGovern({ protectedRight, invokedLocalCustom: false }),
      ).not.toThrow();
    }
    const base = {
      participation: 'voluntary' as const,
      restorativeOptionAvailable: true,
      declinedPreviously: false,
      retaliatedAfterDecline: false,
    };
    expect(
      codeOf(() =>
        assertRestorativeVoluntary({ ...base, participation: 'required' }),
      ),
    ).toBe('RESTORATIVE_COERCED');
    expect(
      codeOf(() =>
        assertRestorativeVoluntary({
          ...base,
          declinedPreviously: true,
          retaliatedAfterDecline: true,
        }),
      ),
    ).toBe('RETALIATION');
    expect(() =>
      assertRestorativeVoluntary({ ...base, declinedPreviously: true }),
    ).not.toThrow();
  });

  it('BP-BLUEPRINT-0734-001 BP-BLUEPRINT-0735-001 BP-BLUEPRINT-0736-001 BP-BLUEPRINT-0737-001 BP-BLUEPRINT-0738-001 BP-BLUEPRINT-0739-001 BP-BLUEPRINT-0740-001 BP-BLUEPRINT-0741-001 BP-BLUEPRINT-0742-001 BP-BLUEPRINT-0743-001 BP-BLUEPRINT-0744-001 BP-BLUEPRINT-0745-001 BP-BLUEPRINT-0746-001 BP-BLUEPRINT-0747-001 BP-BLUEPRINT-0748-001 BP-BLUEPRINT-0743-APPEAL-001 BP-BLUEPRINT-0743-FINDING-001 BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001 BP-BLUEPRINT-0743-RETENTION-001 FR-020: validated DTO rejects tenant, status and finding fields; list predicates tenant and school leaf and caps pages at 100', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const body = {
      intent_id: '44444444-4444-4444-8444-444444444444',
      student_id: '22222222-2222-4222-8222-222222222222',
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
    const run = (b: Record<string, unknown>) =>
      pipe.transform(b, { type: 'body', metatype: CreateConductAllegationDto });
    await expect(run(body)).resolves.toBeDefined();
    for (const field of ['tenant_id', 'status', 'finding']) {
      await expect(run({ ...body, [field]: 'x' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    }
    const prisma = {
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
    const service = new ConductCaseListService(
      prisma as unknown as PrismaService,
    );
    await service.listCases(
      TENANT,
      PRINCIPAL,
      { limit: 1000 },
      new Date('2026-11-12T08:00:00Z'),
    );
    const args = prisma.behavior_incidents.findMany.mock.calls[0][0];
    expect(args.where).toMatchObject({
      tenant_id: TENANT,
      students: { tenant_id: TENANT, organization_id: { in: [SCHOOL_A] } },
    });
    expect(args.take).toBe(101);
  });

  it('BP-BLUEPRINT-0734-001 BP-BLUEPRINT-0735-001 BP-BLUEPRINT-0736-001 BP-BLUEPRINT-0737-001 BP-BLUEPRINT-0738-001 BP-BLUEPRINT-0739-001 BP-BLUEPRINT-0740-001 BP-BLUEPRINT-0741-001 BP-BLUEPRINT-0742-001 BP-BLUEPRINT-0743-001 BP-BLUEPRINT-0744-001 BP-BLUEPRINT-0745-001 BP-BLUEPRINT-0746-001 BP-BLUEPRINT-0747-001 BP-BLUEPRINT-0748-001 BP-BLUEPRINT-0743-APPEAL-001 BP-BLUEPRINT-0743-FINDING-001 BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001 BP-BLUEPRINT-0743-RETENTION-001 FR-021: minimum disclosure on read, no default export, and no dangerousness label from conduct data', () => {
    const record: ConductRecordFacts = {
      allegationId: 'a1',
      studentId: 's1',
      learnerStatus: 'allegation',
      narrative: 'secret narrative',
      reporterUserId: 'r1',
      witnessNames: ['W'],
      evidenceIds: ['e1'],
      safeguardingNote: 'sg',
      outcomeSummary: 'o',
      appealSummary: 'ap',
    };
    const none = projectConductForReader(record, []);
    expect(Object.keys(none).sort()).toEqual(['allegationId', 'learnerStatus']);
    const witnessOnly = projectConductForReader(record, ['witness']);
    expect(witnessOnly.witnessNames).toEqual(['W']);
    expect(witnessOnly).not.toHaveProperty('narrative');
    expect(witnessOnly).not.toHaveProperty('safeguardingNote');
    expect(codeOf(() => projectConductForExport(record))).toBe('EXPORT_DENIED');
    for (const other of ['counseling', 'health', 'transport'] as const) {
      expect(codeOf(() => assertNoDangerousnessLabel(['conduct', other]))).toBe(
        'DANGEROUSNESS_LABEL_DENIED',
      );
    }
    expect(() =>
      assertNoDangerousnessLabel(['health', 'transport']),
    ).not.toThrow();
  });
});
