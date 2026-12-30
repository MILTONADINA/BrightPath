import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PlacementGrantSource } from './tvet-placement-capability.guard';
import { publishPlacementResult } from './tvet-placement-result-publish.helper';
import {
  explainPlacementResultProjection,
  readProjectablePlacementResult,
} from './tvet-placement-result-read.helper';

const TENANT = 'tenant-a';
const ORG = 'org-1';
const PLACEMENT = '11111111-1111-4111-8111-111111111111';

/**
 * US-92.6: letting the planned end date pass with disputed log evidence
 * yields no outcome, no result version and no grade. Nothing in this feature
 * runs on a schedule or derives completion from a date.
 */
describe('US-92.6 the end date passing with disputed logs creates no outcome or grade', () => {
  const pastEnd = {
    student_id: 'stu-1',
    status: 'ongoing',
    under_review: true,
    end_date: new Date(Date.UTC(2026, 0, 31)),
    students: { organization_id: ORG },
    student_program_enrollments: { program_id: 'prog-1' },
  };
  let prisma: {
    industry_attachments: {
      findFirst: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    placement_outcomes: { findFirst: jest.Mock; create: jest.Mock };
    placement_log_disputes: { findFirst: jest.Mock };
    placement_result_versions: { findFirst: jest.Mock; create: jest.Mock };
    placement_result_appeals: { findFirst: jest.Mock };
    placement_conflict_declarations: { findMany: jest.Mock };
    students: { findFirst: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(() => {
    prisma = {
      industry_attachments: {
        findFirst: jest.fn().mockResolvedValue(pastEnd),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      placement_outcomes: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      placement_log_disputes: {
        findFirst: jest.fn().mockResolvedValue({ id: 'dispute-1' }),
      },
      placement_result_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      placement_result_appeals: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      placement_conflict_declarations: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({ profile_id: 'learner-1' }),
      },
      $transaction: jest.fn(),
    };
  });

  const q = { tenantId: TENANT, organizationId: ORG, placementId: PLACEMENT };

  it('US-92.6 the award/grade projection reads nothing: no outcome exists, so no result is published', async () => {
    const db = prisma as unknown as PrismaService;
    expect(await explainPlacementResultProjection(db, q)).toEqual({
      state: 'none',
      result: null,
    });
    expect(await readProjectablePlacementResult(db, q)).toBeNull();
    // The projection gate never reads the placement row, its dates or final_score.
    expect(prisma.industry_attachments.findFirst).not.toHaveBeenCalled();
    expect(prisma.placement_outcomes.create).not.toHaveBeenCalled();
    expect(prisma.industry_attachments.update).not.toHaveBeenCalled();
    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
  });

  it('US-92.6 publishing is impossible without a recorded outcome; the placement stays under review and nothing is written', async () => {
    const grants: PlacementGrantSource = {
      granted: jest.fn().mockResolvedValue(['placement.result.publish']),
    };
    const audit = { logAwait: jest.fn() } as unknown as AuditService;
    await expect(
      publishPlacementResult(
        prisma as unknown as PrismaService,
        audit,
        grants,
        {
          placementId: PLACEMENT,
          tenantId: TENANT,
          actorId: 'publisher-1',
          organizationScope: { tenantWide: false, organizationIds: [ORG] },
          input: {
            intent_id: 'intent-after-end-date',
            outcome_id: '22222222-2222-4222-8222-222222222222',
            base_result_version: 0,
            reason: 'End date passed',
          },
        },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.placement_result_versions.create).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.industry_attachments.update).not.toHaveBeenCalled();
    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('US-92.6 no scheduler, timer or date comparison can create an outcome, result or grade', () => {
    const dir = __dirname;
    const sources = readdirSync(dir).filter(
      (f) =>
        /^tvet-placement-(result|outcome)/.test(f) &&
        f.endsWith('.ts') &&
        !f.endsWith('.spec.ts'),
    );
    expect(sources.length).toBeGreaterThan(0);
    for (const f of sources) {
      const code = readFileSync(join(dir, f), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      expect({
        f,
        cron: /@Cron|@Interval|@Timeout|setInterval|setTimeout|SchedulerRegistry/.test(
          code,
        ),
      }).toEqual({ f, cron: false });
      expect({ f, date: /end_date|start_date|planned_end/.test(code) }).toEqual(
        { f, date: false },
      );
      expect({
        f,
        score:
          /final_score|industry_supervisor_score|institution_assessor_score/.test(
            code,
          ),
      }).toEqual({ f, score: false });
    }
  });
});
