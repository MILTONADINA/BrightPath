import {
  RECORD_BOUNDARY_GRANTS,
  RECORD_BOUNDARY_OPERATIONS as OPS,
  RECORD_BOUNDARY_PROFILE_DENIED,
} from '../../common/capabilities/record-boundaries.capabilities';
import { ErrorCode } from '../../common/errors/error-codes';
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
 * US-31.7: report cards are content-addressed, linked and revocable. No role
 * holds any report-card capability; a named school grant admits the issue
 * routes (report-card-issue.grant-chain.spec.ts) and the release fence keeps
 * them off in a restricted runtime (record-boundary-report-card.release.spec).
 * A caller whose scope names no school of the record reads nothing more.
 */
describe('US-31.7 report cards are deny-by-default', () => {
  const noSchool = { tenantWide: false, organizationIds: [] };

  /** Answers the one scoping read with SCHOOL_A and refuses every other. */
  const scopedOnly = (table: string) =>
    ({
      [table]: {
        findFirst: () => Promise.resolve({ organization_id: SCHOOL_A }),
      },
    }) as never;

  it('issue and reissue are no longer held by a profile constant', () => {
    expect(RECORD_BOUNDARY_PROFILE_DENIED.has(OPS.REPORT_CARD_ISSUE)).toBe(
      false,
    );
    expect(RECORD_BOUNDARY_PROFILE_DENIED.has(OPS.REPORT_CARD_REISSUE)).toBe(
      false,
    );
  });

  it('no role is granted issue, reissue or read', () => {
    expect(RECORD_BOUNDARY_GRANTS[OPS.REPORT_CARD_ISSUE]).toEqual([]);
    expect(RECORD_BOUNDARY_GRANTS[OPS.REPORT_CARD_REISSUE]).toEqual([]);
    expect(RECORD_BOUNDARY_GRANTS[OPS.REPORT_CARD_ISSUE_READ]).toEqual([]);
  });

  it('issue outside the granted school is not found', async () => {
    const service = new RecordBoundariesReportCardIssuesService(
      scopedOnly('students'),
    );
    const code = await domainCode(() =>
      service.issue(ACTOR, TENANT, noSchool, {
        intent_id: '00000000-0000-4000-8000-000000000601',
        student_id: STUDENT,
        term_id: TERM,
        class_section_id: SECTION,
        template_id: 'report-card-standard-v1',
        locale: 'en',
      }),
    );
    expect(code).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
  });

  it('reissue outside the granted school is not found', async () => {
    const service = new RecordBoundariesReportCardIssuesService(
      scopedOnly('report_card_issues'),
    );
    const code = await domainCode(() =>
      service.reissue(
        ACTOR,
        TENANT,
        noSchool,
        '00000000-0000-4000-8000-000000000602',
        {
          intent_id: '00000000-0000-4000-8000-000000000603',
          reason: 'Correction',
          locale: 'en',
        },
      ),
    );
    expect(code).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
  });
});
