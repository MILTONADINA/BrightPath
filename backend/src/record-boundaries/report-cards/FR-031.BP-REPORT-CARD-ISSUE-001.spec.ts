import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ErrorCode } from '../../common/errors/error-codes';
import { RecordBoundariesIssueReportCardDto } from './dto/report-card-issue.dto';
import { RecordBoundariesReportCardIssueReadService } from './report-card-issue-read.service';
import { resolveReportCardFields } from './report-card-issue-policy.helper';
import { renderReportCard } from './report-card-issue-render.helper';
import {
  assertSourcesUnchanged,
  loadReportCardSources,
  sourceDigestList,
} from './report-card-issue-source.helper';
import { toReportCardIssueView } from './report-card-issue-view.helper';
import {
  domainCode,
  GRADE_1,
  GRADE_2,
  gradeRow,
  SCHOOL_A,
  SCHOOL_B,
  SCOPE,
  sourceDb,
  STUDENT,
  TARGET,
  TENANT,
  TERM,
  SECTION,
} from './report-card-issue.spec-fixtures';

describe('BP-REPORT-CARD-ISSUE-001 FR-031 a changed grade, unapproved field, client PDF or incomplete render fails the issue and nothing partial is issued', () => {
  it.each(['rank', 'gpa', 'percentile'])(
    'BP-REPORT-CARD-ISSUE-001 FR-031: the unapproved %s field fails the issue',
    async (field) => {
      expect(await domainCode(() => resolveReportCardFields([field]))).toBe(
        ErrorCode.REPORT_CARD_ISSUE_FIELD_NOT_APPROVED,
      );
    },
  );

  it('BP-REPORT-CARD-ISSUE-001 FR-031: a grade changed, added or unpublished during rendering fails with SOURCE_CHANGED', async () => {
    const loaded = await loadReportCardSources(
      sourceDb([gradeRow(GRADE_1)]) as never,
      SCOPE,
      TARGET,
    );
    const binding = {
      sourceDigests: sourceDigestList(loaded),
      policyDigest: loaded.policyDigest,
    };
    for (const db of [
      sourceDb([
        gradeRow(GRADE_1, {
          marks: '99.00',
          updatedAt: '2026-11-03T08:00:00.000Z',
        }),
      ]),
      sourceDb([gradeRow(GRADE_1), gradeRow(GRADE_2)]),
      sourceDb([gradeRow(GRADE_1, { published: false })]),
    ]) {
      expect(
        await domainCode(() =>
          assertSourcesUnchanged(db as never, SCOPE, TARGET, binding),
        ),
      ).toBe(ErrorCode.REPORT_CARD_ISSUE_SOURCE_CHANGED);
    }
  });

  it('BP-REPORT-CARD-ISSUE-001 FR-031: an incomplete renderer result is not issued and a client-generated PDF is rejected at the DTO', async () => {
    const sources = await loadReportCardSources(
      sourceDb([
        gradeRow(GRADE_1),
        gradeRow(GRADE_2, { letter: null }),
      ]) as never,
      SCOPE,
      TARGET,
    );
    expect(
      await domainCode(() =>
        renderReportCard({
          target: TARGET,
          sources,
          fields: resolveReportCardFields(['letter_grade']),
          locale: 'en',
          supersedesId: null,
        }),
      ),
    ).toBe(ErrorCode.REPORT_CARD_ISSUE_RENDER_INCOMPLETE);
    const dto = plainToInstance(RecordBoundariesIssueReportCardDto, {
      intent_id: '00000000-0000-4000-8000-000000000411',
      student_id: STUDENT,
      term_id: TERM,
      class_section_id: SECTION,
      template_id: 'report-card-standard-v1',
      locale: 'en',
      document: 'JVBERi0',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toContain('document');
  });

  it('BP-REPORT-CARD-ISSUE-001 FR-031: a failed channel leaves publication PUBLISHED with delivery FAILED and a revoked guardian is denied retrieval', async () => {
    const view = toReportCardIssueView(
      {
        id: 'i1',
        student_id: STUDENT,
        term_id: TERM,
        class_section_id: SECTION,
        publication_state: 'PUBLISHED',
        source_digests: [],
        fields: [],
        document: {},
        issued_at: new Date(),
        supersedes_id: null,
        reason: null,
      } as never,
      null,
      [
        {
          channel: 'sms',
          state: 'FAILED',
          failure_code: 'PROVIDER.TIMEOUT',
          recorded_at: new Date(),
        },
      ],
    );
    expect(view.publication_state).toBe('PUBLISHED');
    expect(view.deliveries[0]).toMatchObject({
      channel: 'sms',
      state: 'FAILED',
    });
    const prisma = {
      report_card_issues: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'i1', organization_id: SCHOOL_A }),
      },
    };
    const reads = new RecordBoundariesReportCardIssueReadService(
      prisma as never,
    );
    for (const scope of [
      { tenantWide: false, organizationIds: [SCHOOL_B] },
      { tenantWide: false, organizationIds: [] },
    ]) {
      expect(await domainCode(() => reads.get(TENANT, scope, 'i1'))).toBe(
        ErrorCode.RECORD_BOUNDARY_NOT_FOUND,
      );
    }
  });
});
