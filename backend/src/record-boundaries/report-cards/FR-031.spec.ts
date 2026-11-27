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

/**
 * FR-031 (BP-REPORT-CARD-ISSUE-001): a grade changed during rendering or an
 * unapproved rank/GPA field fails the issue; a client-generated PDF or an
 * incomplete renderer result is never issued; a failed channel leaves
 * publication true and delivery failed; a revoked guardian is denied.
 */
describe('FR-031 report-card issue failures are typed and nothing partial is issued', () => {
  it.each([
    'rank',
    'class_rank',
    'gpa',
    'position',
    'points',
    'percentile',
    'unknown_field',
  ])('refuses the unapproved field %s', async (field) => {
    expect(await domainCode(() => resolveReportCardFields([field]))).toBe(
      ErrorCode.REPORT_CARD_ISSUE_FIELD_NOT_APPROVED,
    );
  });

  it('a grade saved while rendering fails the issue with SOURCE_CHANGED', async () => {
    const rendered = await loadReportCardSources(
      sourceDb([gradeRow(GRADE_1)]) as never,
      SCOPE,
      TARGET,
    );
    const changed = sourceDb([
      gradeRow(GRADE_1, {
        marks: '90.00',
        updatedAt: '2026-11-02T08:00:00.000Z',
      }),
    ]);
    const code = await domainCode(() =>
      assertSourcesUnchanged(changed as never, SCOPE, TARGET, {
        sourceDigests: sourceDigestList(rendered),
        policyDigest: rendered.policyDigest,
      }),
    );
    expect(code).toBe(ErrorCode.REPORT_CARD_ISSUE_SOURCE_CHANGED);
  });

  it('a grade added or unpublished during rendering also fails with SOURCE_CHANGED', async () => {
    const rendered = await loadReportCardSources(
      sourceDb([gradeRow(GRADE_1)]) as never,
      SCOPE,
      TARGET,
    );
    const binding = {
      sourceDigests: sourceDigestList(rendered),
      policyDigest: rendered.policyDigest,
    };
    const added = sourceDb([gradeRow(GRADE_1), gradeRow(GRADE_2)]);
    const unpublished = sourceDb([gradeRow(GRADE_1, { published: false })]);
    expect(
      await domainCode(() =>
        assertSourcesUnchanged(added as never, SCOPE, TARGET, binding),
      ),
    ).toBe(ErrorCode.REPORT_CARD_ISSUE_SOURCE_CHANGED);
    expect(
      await domainCode(() =>
        assertSourcesUnchanged(unpublished as never, SCOPE, TARGET, binding),
      ),
    ).toBe(ErrorCode.REPORT_CARD_ISSUE_SOURCE_CHANGED);
  });

  it('unpublished, absent, under-correction or policy-less sources are SOURCE_NOT_PUBLISHED', async () => {
    const cases = [
      sourceDb([gradeRow(GRADE_1, { published: false })]),
      sourceDb([]),
      sourceDb([gradeRow(GRADE_1)], 1),
      sourceDb([gradeRow(GRADE_1)], 0, false),
    ];
    for (const db of cases) {
      expect(
        await domainCode(() =>
          loadReportCardSources(db as never, SCOPE, TARGET),
        ),
      ).toBe(ErrorCode.REPORT_CARD_ISSUE_SOURCE_NOT_PUBLISHED);
    }
  });

  it('an incomplete render (a rendered field without a value) issues nothing', async () => {
    const sources = await loadReportCardSources(
      sourceDb([
        gradeRow(GRADE_1),
        gradeRow(GRADE_2, { letter: null }),
      ]) as never,
      SCOPE,
      TARGET,
    );
    const code = await domainCode(() =>
      renderReportCard({
        target: TARGET,
        sources,
        fields: resolveReportCardFields(['letter_grade']),
        locale: 'en',
        supersedesId: null,
      }),
    );
    expect(code).toBe(ErrorCode.REPORT_CARD_ISSUE_RENDER_INCOMPLETE);
  });

  it('a client-supplied document or PDF is not part of the contract (unknown fields are rejected)', async () => {
    const dto = plainToInstance(RecordBoundariesIssueReportCardDto, {
      intent_id: '00000000-0000-4000-8000-000000000401',
      student_id: STUDENT,
      term_id: TERM,
      class_section_id: SECTION,
      template_id: 'report-card-standard-v1',
      locale: 'en',
      pdf_base64: 'JVBERi0xLjQK',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toContain('pdf_base64');
  });

  it('a failed delivery channel leaves publication PUBLISHED and the delivery FAILED', () => {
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
          channel: 'email',
          state: 'FAILED',
          failure_code: 'PROVIDER.TIMEOUT',
          recorded_at: new Date(),
        },
      ],
    );
    expect(view.publication_state).toBe('PUBLISHED');
    expect(view.deliveries[0]).toMatchObject({
      channel: 'email',
      state: 'FAILED',
    });
  });

  it('retrieval re-checks current authority: another school or a guardian without staff scope gets 404', async () => {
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
    const otherSchool = { tenantWide: false, organizationIds: [SCHOOL_B] };
    const revokedGuardian = { tenantWide: false, organizationIds: [] };
    for (const scope of [otherSchool, revokedGuardian]) {
      expect(await domainCode(() => reads.get(TENANT, scope, 'i1'))).toBe(
        ErrorCode.RECORD_BOUNDARY_NOT_FOUND,
      );
    }
    expect(prisma.report_card_issues.findFirst.mock.calls[0][0].where).toEqual({
      id: 'i1',
      tenant_id: TENANT,
    });
  });
});
