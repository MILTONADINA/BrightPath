import {
  ArgumentsHost,
  EXCEPTION_FILTERS_METADATA,
  ForbiddenException,
} from '@nestjs/common';
import { CounselingDenialAuditFilter } from './counseling-denial-audit.filter';
import { CounselingActionsController } from './counseling-actions.controller';
import { CounselingQueriesController } from './counseling-queries.controller';
import { CounselingController } from './counseling.controller';
import { WelfareRecordsController } from './welfare-records.controller';
import { CounselingCaseNotesController } from './counseling-case-notes.controller';
import { CounselingReferralsController } from './counseling-referrals.controller';
import { CounselingDisclosuresController } from './counseling-disclosures.controller';
import { CounselingDisclosuresReceivedController } from './counseling-disclosures-received.controller';
import { CounselingPolicyController } from './counseling-policy.controller';
import { CounselingCasesController } from './counseling-cases.controller';
import { CounselingSupportPlanController } from './counseling-support-plan.controller';
import { CounselingSafetyActionController } from './counseling-safety-action.controller';
import { CounselingSafeguardingController } from './counseling-safeguarding.controller';
import { AuditService } from '../audit/audit.service';

const NOTE_TEXT = 'learner disclosed a private matter in the note';

function hostFor(req: Record<string, unknown>) {
  const response = { status: jest.fn(), json: jest.fn() };
  response.status.mockReturnValue(response);
  const host = {
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;
  return { host, response };
}

describe('counseling denial audit filter (FR-008)', () => {
  let audit: { log: jest.Mock };
  let filter: CounselingDenialAuditFilter;

  beforeEach(() => {
    audit = { log: jest.fn() };
    filter = new CounselingDenialAuditFilter(audit as unknown as AuditService);
  });

  const roleDenied = () =>
    new ForbiddenException('User lacks the required role');

  it('FR-008: a RolesGuard 403 on a counseling route writes one audit fact with scope and operation only', () => {
    const { host, response } = hostFor({
      method: 'POST',
      route: { path: '/counseling/cases/:caseId/notes' },
      path: '/counseling/cases/5f1d0c2e-0000-4000-8000-000000000001/notes',
      user: { sub: 'actor-1', tenant_id: 'tenant-1' },
      body: { body: NOTE_TEXT },
    });

    filter.catch(roleDenied(), host);

    expect(audit.log).toHaveBeenCalledTimes(1);
    expect(audit.log).toHaveBeenCalledWith({
      tenantId: 'tenant-1',
      userId: 'actor-1',
      action: 'READ',
      resourceType: 'CounselingOperation',
      changes: {
        scope: 'role_denied',
        operation: 'POST /counseling/cases/:caseId/notes',
        category: 'note',
        purpose: 'legacy.role_gate',
      },
    });
    expect(response.status).toHaveBeenCalledWith(403);
  });

  it('FR-008: the audit fact carries no note text, body or concrete identifiers', () => {
    const { host } = hostFor({
      method: 'GET',
      route: { path: '/counseling/cases/:caseId' },
      path: '/counseling/cases/5f1d0c2e-0000-4000-8000-000000000001',
      user: { sub: 'actor-1', tenant_id: 'tenant-1' },
      body: { body: NOTE_TEXT },
      query: { q: NOTE_TEXT },
    });

    filter.catch(roleDenied(), host);

    const logged = JSON.stringify(audit.log.mock.calls);
    expect(logged).not.toContain(NOTE_TEXT);
    expect(logged).not.toContain('5f1d0c2e-0000-4000-8000-000000000001');
  });

  it('FR-008: a denial without a verified tenant is not written to the audit trail but still returns 403', () => {
    const { host, response } = hostFor({
      method: 'GET',
      route: { path: '/counseling/cases/:caseId' },
      url: '/counseling/cases/x',
      user: undefined,
    });

    filter.catch(roleDenied(), host);

    expect(audit.log).not.toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(403);
  });

  it('FR-008: every counseling controller applies the denial audit filter', () => {
    const controllers = [
      CounselingController,
      CounselingQueriesController,
      CounselingActionsController,
      WelfareRecordsController,
      CounselingCaseNotesController,
      CounselingReferralsController,
      CounselingDisclosuresController,
      CounselingSafeguardingController,
      CounselingDisclosuresReceivedController,
      CounselingPolicyController,
      CounselingCasesController,
      CounselingSupportPlanController,
      CounselingSafetyActionController,
    ];
    for (const controller of controllers) {
      const filters = Reflect.getMetadata(
        '__exceptionFilters__',
        controller,
      ) as unknown[];
      expect(filters).toEqual([CounselingDenialAuditFilter]);
    }
  });
});
