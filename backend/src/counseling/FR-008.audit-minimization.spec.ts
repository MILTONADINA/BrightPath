import { ArgumentsHost, ForbiddenException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  AUDIT_FACT_REDACTED,
  categoryOfOperation,
  categoryOfRoute,
  counselingAuditFact,
} from './counseling-audit-fact.helper';
import { CounselingCapabilityService } from './counseling-capability.service';
import { requireCaseAccess } from './counseling-case-access.helper';
import { CounselingDenialAuditFilter } from './counseling-denial-audit.filter';
import { CounselingLegacyAccessService } from './counseling-legacy-access.service';
import { holdAudit } from './counseling-safeguarding.helper';
import { supportActionAudit } from './counseling-support-plan.helper';

/**
 * FR-008: every counseling read, write and denial MUST emit an audit fact that
 * carries category, scope and purpose but no note text, risk label or learner
 * free text (INV-AUTHZ audit minimization; BP-AUDIT-WRITE-001).
 */
const TENANT = '10000000-0000-4000-8000-0000000f0081';
const SCHOOL = '20000000-0000-4000-8000-0000000f0081';
const CASE_ID = '60000000-0000-4000-8000-0000000f0081';
const LEARNER = '40000000-0000-4000-8000-0000000f0081';
const ACTOR = '30000000-0000-4000-8000-0000000f0081';
const NOTE_TEXT = 'learner disclosed a private matter at home';
const RISK_LABEL = 'HIGH RISK';

const CATEGORIES = [
  'referral',
  'case',
  'note',
  'support_plan',
  'safety_action',
  'disclosure',
  'safeguarding',
  'policy',
  'session',
  'welfare',
  'statistics',
];

function expectMinimized(changes: Record<string, unknown>): void {
  expect(CATEGORIES).toContain(changes.category);
  expect(typeof changes.scope).toBe('string');
  expect(typeof changes.purpose).toBe('string');
  const flat = JSON.stringify(changes);
  for (const forbidden of [NOTE_TEXT, RISK_LABEL, LEARNER, CASE_ID]) {
    expect(flat).not.toContain(forbidden);
  }
}

describe('FR-008 every counseling audit fact carries category, scope and purpose', () => {
  describe('the fact builder', () => {
    it('always carries category, scope and purpose', () => {
      const fact = counselingAuditFact({
        category: 'note',
        scope: 'note.version.appended',
        purpose: 'counseling.note.write',
        extra: { version: 2 },
      });
      expect(fact).toEqual({
        version: 2,
        category: 'note',
        scope: 'note.version.appended',
        purpose: 'counseling.note.write',
      });
    });

    it('carries no note text, risk label or learner free text: free text is redacted', () => {
      const fact = counselingAuditFact({
        category: 'case',
        scope: 'case.reassigned',
        purpose: 'counseling.case.reassign',
        extra: { reason_code: NOTE_TEXT, state: RISK_LABEL },
      });
      expect(fact.reason_code).toBe(AUDIT_FACT_REDACTED);
      expect(fact.state).toBe(AUDIT_FACT_REDACTED);
      expectMinimized(fact);
    });

    it('drops content keys and learner identifiers entirely', () => {
      const fact = counselingAuditFact({
        category: 'note',
        scope: 'note.list',
        purpose: 'counseling.note.read',
        extra: { body: 'x', learner_id: 'y', risk_label: 'z', note: 'n' },
      });
      expect(Object.keys(fact).sort()).toEqual(
        ['category', 'purpose', 'scope'].sort(),
      );
    });

    it('a caller cannot overwrite category, scope or purpose through extras', () => {
      const fact = counselingAuditFact({
        category: 'policy',
        scope: 'policy_denied',
        purpose: 'counseling.policy.draft',
        extra: { category: 'statistics', purpose: 'other' },
      });
      expect(fact.category).toBe('policy');
      expect(fact.purpose).toBe('counseling.policy.draft');
    });

    it('maps every operation id and route template onto its partition', () => {
      expect(categoryOfOperation('counseling.safeguarding.place')).toBe(
        'safeguarding',
      );
      expect(categoryOfOperation('counseling.plan.share')).toBe('support_plan');
      expect(categoryOfOperation('counseling.safety.act')).toBe(
        'safety_action',
      );
      expect(categoryOfOperation('counseling.disclosure.decide')).toBe(
        'disclosure',
      );
      expect(categoryOfOperation('policy.publish')).toBe('policy');
      expect(categoryOfOperation('counseling.constructor')).toBe('case');
      expect(categoryOfRoute('/counseling/cases/:caseId/notes')).toBe('note');
      expect(categoryOfRoute('/counseling/cases/:caseId/support-plan')).toBe(
        'support_plan',
      );
      expect(categoryOfRoute('/counseling/referrals/:referralId/case')).toBe(
        'case',
      );
      expect(categoryOfRoute('/counseling/referrals/mine')).toBe('referral');
      expect(categoryOfRoute('/counseling/welfare-records')).toBe('welfare');
      expect(categoryOfRoute('/counseling/statistics')).toBe('statistics');
      expect(categoryOfRoute('/counseling/sessions/:id/complete')).toBe(
        'session',
      );
    });
  });

  describe('denials', () => {
    it('a case-access denial carries category, scope, purpose (the capability) and operation only', async () => {
      const log = jest.fn();
      const db = {
        counseling_cases: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: CASE_ID, organization_id: SCHOOL }),
        },
        counseling_case_assignments: { findFirst: jest.fn() },
      };
      const capability = {
        has: jest.fn().mockResolvedValue(false),
      } as unknown as CounselingCapabilityService;
      await expect(
        requireCaseAccess(
          db as never,
          { capability, audit: { log } as unknown as AuditService },
          {
            tenantId: TENANT,
            actorId: ACTOR,
            caseId: CASE_ID,
            capability: 'counseling.note.read',
            operation: 'counseling.note.list',
          },
        ),
      ).rejects.toBeDefined();
      const changes = log.mock.calls[0][0].changes;
      expect(changes).toEqual({
        category: 'note',
        scope: 'case_denied',
        purpose: 'counseling.note.read',
        operation: 'counseling.note.list',
      });
      expectMinimized(changes);
    });

    it('a role denial on a counseling route carries category, scope, purpose and the route template only', () => {
      const log = jest.fn();
      const filter = new CounselingDenialAuditFilter({
        log,
      } as unknown as AuditService);
      const response = { status: jest.fn(), json: jest.fn() };
      response.status.mockReturnValue(response);
      const host = {
        switchToHttp: () => ({
          getRequest: () => ({
            method: 'GET',
            route: { path: '/counseling/cases/:caseId/safeguarding-holds' },
            path: `/counseling/cases/${CASE_ID}/safeguarding-holds`,
            user: { sub: ACTOR, tenant_id: TENANT },
            body: { body: NOTE_TEXT },
          }),
          getResponse: () => response,
        }),
      } as unknown as ArgumentsHost;
      filter.catch(new ForbiddenException('role'), host);
      const changes = log.mock.calls[0][0].changes;
      expect(changes).toEqual({
        category: 'safeguarding',
        scope: 'role_denied',
        purpose: 'legacy.role_gate',
        operation: 'GET /counseling/cases/:caseId/safeguarding-holds',
      });
      expectMinimized(changes);
    });

    it('a legacy session denial carries category session and its assignment purpose', async () => {
      const log = jest.fn();
      const prisma = {
        staff: { findFirst: jest.fn().mockResolvedValue(null) },
        counseling_sessions: { findFirst: jest.fn() },
      } as unknown as PrismaService;
      const service = new CounselingLegacyAccessService(prisma, {
        log,
      } as unknown as AuditService);
      await expect(
        service.requireOwnSession(TENANT, undefined, ACTOR, CASE_ID),
      ).rejects.toBeDefined();
      const changes = log.mock.calls[0][0].changes;
      expect(changes).toEqual({
        category: 'session',
        scope: 'session_denied',
        purpose: 'session.counselor_assignment',
      });
    });
  });

  describe('reads and writes', () => {
    it('a safeguarding read and write carry category safeguarding and the capability as purpose', () => {
      const read = holdAudit(
        TENANT,
        ACTOR,
        'READ',
        'hold.list',
        'counseling.safeguarding.read',
      );
      const write = holdAudit(
        TENANT,
        ACTOR,
        'CREATE',
        'hold.placed',
        'counseling.safeguarding.hold',
      );
      for (const fact of [read, write]) {
        expect(fact.resourceType).toBe('CounselingSafeguardingHold');
        expectMinimized(fact.changes as Record<string, unknown>);
      }
      expect(read.changes).toMatchObject({
        category: 'safeguarding',
        purpose: 'counseling.safeguarding.read',
      });
    });

    it('a support-action share carries category support_plan and never the action text', () => {
      const fact = supportActionAudit(TENANT, ACTOR, 'CREATE', {
        scope: 'support_action.shared',
        purpose: 'counseling.plan.write',
      });
      expect(fact.changes).toEqual({
        category: 'support_plan',
        scope: 'support_action.shared',
        purpose: 'counseling.plan.write',
      });
    });
  });
});

describe('feature 10 BP-AUDIT-WRITE-001 FR-008: read, write and denial audit facts carry category, scope and purpose but no free text', () => {
  it('BP-AUDIT-WRITE-001 FR-008: a denial, a read and a write each emit a minimized fact even when handed note text and a risk label', async () => {
    const log = jest.fn();
    const db = {
      counseling_cases: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: CASE_ID, organization_id: SCHOOL }),
      },
      counseling_case_assignments: { findFirst: jest.fn() },
    };
    const capability = {
      has: jest.fn().mockResolvedValue(false),
    } as unknown as CounselingCapabilityService;
    await expect(
      requireCaseAccess(
        db as never,
        { capability, audit: { log } as unknown as AuditService },
        {
          tenantId: TENANT,
          actorId: ACTOR,
          caseId: CASE_ID,
          capability: 'counseling.note.read',
          operation: 'counseling.note.list',
        },
      ),
    ).rejects.toBeDefined();
    const denial = log.mock.calls[0][0].changes as Record<string, unknown>;

    const read = counselingAuditFact({
      category: 'note',
      scope: 'note.list',
      purpose: 'counseling.note.read',
      extra: { body: NOTE_TEXT, risk_label: RISK_LABEL, learner_id: LEARNER },
    });
    const write = counselingAuditFact({
      category: 'case',
      scope: 'case.reassigned',
      purpose: 'counseling.case.reassign',
      extra: { state: RISK_LABEL, reason_code: NOTE_TEXT, version: 3 },
    });

    expect(denial).toMatchObject({
      category: 'note',
      scope: 'case_denied',
      purpose: 'counseling.note.read',
    });
    expect(read).toEqual({
      category: 'note',
      scope: 'note.list',
      purpose: 'counseling.note.read',
    });
    expect(write).toEqual({
      category: 'case',
      scope: 'case.reassigned',
      purpose: 'counseling.case.reassign',
      state: AUDIT_FACT_REDACTED,
      reason_code: AUDIT_FACT_REDACTED,
      version: 3,
    });
    for (const fact of [denial, read, write]) expectMinimized(fact);
  });
});
