import {
  RECORD_BOUNDARY_GRANTS,
  RECORD_BOUNDARY_OPERATIONS as OPS,
  RECORD_BOUNDARY_PROFILE_DENIED,
} from '../../common/capabilities/record-boundaries.capabilities';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  isReportCardIssueApproved,
  isReportCardReissueApproved,
} from './report-card-issue-policy.helper';
import { RecordBoundariesReportCardIssuesService } from './report-card-issues.service';
import {
  ACTOR,
  domainCode,
  SCHOOL_A,
  SECTION,
  STUDENT,
  TENANT,
  TERM,
} from './report-card-issue.spec-fixtures';

/**
 * US-31.7: report cards are content-addressed, linked and revocable. In
 * FIRST_SCHOOL_PORTAL_V1 report cards are an owner-decision candidate that is
 * default-off (O-31-3), so issue and reissue refuse before any domain read and
 * no role holds any report-card capability (OWNER-GRANT-001).
 */
describe('US-31.7 report cards are default-off and deny-by-default', () => {
  const prismaTrap = () =>
    new Proxy(
      {},
      {
        get: () => {
          throw new Error(
            'no domain read may happen before the profile refusal',
          );
        },
      },
    );

  it('issue and reissue are not approved by the profile', () => {
    expect(isReportCardIssueApproved()).toBe(false);
    expect(isReportCardReissueApproved()).toBe(false);
    expect(RECORD_BOUNDARY_PROFILE_DENIED.has(OPS.REPORT_CARD_ISSUE)).toBe(
      true,
    );
    expect(RECORD_BOUNDARY_PROFILE_DENIED.has(OPS.REPORT_CARD_REISSUE)).toBe(
      true,
    );
  });

  it('no role is granted issue, reissue or read', () => {
    expect(RECORD_BOUNDARY_GRANTS[OPS.REPORT_CARD_ISSUE]).toEqual([]);
    expect(RECORD_BOUNDARY_GRANTS[OPS.REPORT_CARD_REISSUE]).toEqual([]);
    expect(RECORD_BOUNDARY_GRANTS[OPS.REPORT_CARD_ISSUE_READ]).toEqual([]);
  });

  it('issue refuses with REPORT_CARD.ISSUE.NOT_APPROVED before touching the database', async () => {
    const service = new RecordBoundariesReportCardIssuesService(
      prismaTrap() as never,
    );
    const scope = { tenantWide: false, organizationIds: [SCHOOL_A] };
    const code = await domainCode(() =>
      service.issue(ACTOR, TENANT, scope, {
        intent_id: '00000000-0000-4000-8000-000000000601',
        student_id: STUDENT,
        term_id: TERM,
        class_section_id: SECTION,
        template_id: 'report-card-standard-v1',
        locale: 'en',
      }),
    );
    expect(code).toBe(ErrorCode.REPORT_CARD_ISSUE_NOT_APPROVED);
  });

  it('reissue refuses with REPORT_CARD.ISSUE.NOT_APPROVED before touching the database', async () => {
    const service = new RecordBoundariesReportCardIssuesService(
      prismaTrap() as never,
    );
    const scope = { tenantWide: true, organizationIds: [] };
    const code = await domainCode(() =>
      service.reissue(
        ACTOR,
        TENANT,
        scope,
        '00000000-0000-4000-8000-000000000602',
        {
          intent_id: '00000000-0000-4000-8000-000000000603',
          reason: 'Correction',
          locale: 'en',
        },
      ),
    );
    expect(code).toBe(ErrorCode.REPORT_CARD_ISSUE_NOT_APPROVED);
  });
});
