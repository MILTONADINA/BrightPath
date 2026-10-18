/**
 * Principal Portal - Dashboard & Grade Release
 */

import { backendApi } from '../backendApi';
import { fetchAllNumberedRows } from '../pagination';
import { isLeaveFamilyAbsent } from '../leave-flag';

/** One term assessment as the grade-release screen needs it. */
export interface TermReleaseAssessment {
  id: string;
  name: string;
  type: string;
  max_marks: number;
  due_date: string | null;
  is_published: boolean;
  created_at: string;
  terms?: { name: string } | null;
}

/**
 * PublishAssessmentsDto caps `assessmentIds` at 100 per request
 * (`@ArrayMaxSize(100)`), so a whole-term release must be sent in batches.
 */
export const PUBLISH_ASSESSMENTS_BATCH_SIZE = 100;

/** One page of /grades/assessments/list. */
interface TermReleasePage {
  data: TermReleaseAssessment[];
  meta?: { total: number; page: number; limit: number; hasMore: boolean };
}

/** Matches the backend list DTO's max page size. */
const RELEASE_PAGE_SIZE = 100;

/** Outstanding overdue total, in ONE denomination, with that denomination. */
export interface OverdueFees {
  count: number;
  total: string;
  currency: string | null;
}

export const principalPortalService = {
  async getPendingApprovals(
    schoolId: string
  ): Promise<{ assessments: number; expenses: number; leaveRequests: number }> {
    try {
      const { data } = await backendApi.get<{
        assessments: number;
        expenses: number;
        leaveRequests: number;
      }>(`/principal/approvals/counts`, { params: { schoolId } });
      return data;
    } catch {
      const [assessments, expenses, leaveRequests] = await Promise.all([
        backendApi.get<{ count: number }>('/principal/approvals/assessments/count', {
          params: { schoolId },
        }),
        backendApi.get<{ count: number }>('/principal/approvals/expenses/count', {
          params: { schoolId, status: 'pending' },
        }),
        backendApi
          .get<{ count: number }>('/principal/approvals/leave-requests/count', {
            params: { schoolId, status: 'pending' },
          })
          .catch((error: unknown) => {
            // 404 = leave family off for this tenant: no pending leave, not a failed count.
            if (isLeaveFamilyAbsent(error)) return { data: { count: 0 } };
            throw error;
          }),
      ]);
      return {
        assessments: assessments.data?.count ?? 0,
        expenses: expenses.data?.count ?? 0,
        leaveRequests: leaveRequests.data?.count ?? 0,
      };
    }
  },

  async getRecentCommunications(
    _tenantId: string,
    limit = 5
  ): Promise<
    {
      id: string;
      subject: string | null;
      channel: string | null;
      status: string | null;
      created_at: string;
      metadata: unknown;
    }[]
  > {
    // tenant_id is derived server-side from the JWT. `sort` is not whitelisted by
    // the notifications DTO (forbidNonWhitelisted → 400), so only `limit` is sent.
    const { data } = await backendApi.get<
      {
        id: string;
        subject: string | null;
        channel: string | null;
        status: string | null;
        created_at: string;
        metadata: unknown;
      }[]
    >('/notifications', { params: { limit } });
    return data ?? [];
  },

  async getUpcomingEvents(
    _schoolId: string,
    limit = 3
  ): Promise<
    {
      id: string;
      title: string;
      start_date: string;
      end_date: string;
      event_type: string | null;
    }[]
  > {
    // Dedicated upcoming-events route (tenant-scoped from JWT). The generic
    // /calendar/events list rejects schoolId/fromDate/limit/sort (forbidNonWhitelisted → 400).
    const { data } = await backendApi.get<
      Array<{
        id: string;
        title: string;
        startDate: string;
        endDate: string;
        type: string | null;
      }>
    >('/calendar/events/upcoming', { params: { limit } });
    return (data ?? []).map((e) => ({
      id: e.id,
      title: e.title,
      start_date: e.startDate,
      end_date: e.endDate,
      event_type: e.type,
    }));
  },

  async getSystemAlerts(
    _tenantId: string
  ): Promise<{ type: string; message: string; action?: string }[]> {
    // tenant_id is derived server-side from the JWT — never sent by the client.
    const { data } = await backendApi.get<{ type: string; message: string; action?: string }[]>(
      '/principal/system-alerts'
    );
    return data ?? [];
  },

  async getOverdueFees(_tenantId: string): Promise<OverdueFees> {
    // tenant_id is derived server-side from the JWT — never sent by the client.
    // `currency` is the ISO-4217 unit the aggregate was narrowed to; null means
    // the server named none, in which case the caller must fall back to the
    // tenant's configured formatter rather than assume KES.
    const { data } = await backendApi.get<OverdueFees>('/finance/overdue-fees');
    return data ?? { count: 0, total: '0.00', currency: null };
  },

  async getCurrentTerm(
    _tenantId: string,
    today: string
  ): Promise<{
    id: string;
    name: string;
    start_date: string;
    end_date: string;
  } | null> {
    // There is no `/academic/terms/current` route; `current` would be parsed as a
    // term :id (uuid) → 400. Fetch the tenant's terms (tenant-scoped from the JWT)
    // and pick the one flagged `is_current` (falling back to the date-spanning term).
    const { data } = await backendApi.get<
      {
        id: string;
        name: string;
        start_date: string;
        end_date: string;
        is_current?: boolean;
      }[]
    >('/academic/terms');
    // INV-TRUTH-001: an empty successful list has no current term; a rejected
    // list must propagate instead of becoming that legitimate null state.
    const terms = data ?? [];
    // R121-35 / INV-TIME-001: term bounds are @db.Date calendar days. The
    // caller must supply its tenant-resolved day; an API mapper has no zone
    // context and must never substitute a browser/UTC instant.
    const current =
      terms.find((t) => t.is_current) ??
      terms.find((t) => t.start_date.slice(0, 10) <= today && t.end_date.slice(0, 10) >= today) ??
      null;
    return current
      ? {
          id: current.id,
          name: current.name,
          start_date: current.start_date,
          end_date: current.end_date,
        }
      : null;
  },

  async getTermAssessmentsForRelease(
    _tenantId: string,
    termId: string
  ): Promise<TermReleaseAssessment[]> {
    // `/grades/assessments` answers with a BARE array hard-capped at 100 rows
    // (GradesAssessmentsService.findAllAssessments → `take: 100`) and carries no
    // total / hasMore / cursor, so a term with more than 100 assessments was
    // silently truncated: the release totals and "Select All Unreleased" only
    // ever covered the newest 100 while older assessments stayed hidden and
    // unreleased. `/grades/assessments/list` is the paginated twin and returns
    // { data, meta: { total, page, limit, hasMore } }; walk it to completion so
    // the release screen sees the WHOLE term or fails loudly.
    // ListAssessmentsQueryDto whitelists only page/limit/search/class_id/term_id —
    // sending `sort` would trip forbidNonWhitelisted → 400.
    return fetchAllNumberedRows<TermReleaseAssessment>(
      async (page) => {
        const { data } = await backendApi.get<TermReleasePage>('/grades/assessments/list', {
          params: { term_id: termId, page, limit: RELEASE_PAGE_SIZE },
        });
        const meta = data?.meta;
        // A bare array (the old capped endpoint's shape) has no meta. Truncating
        // silently is what hid older assessments from release, so fail loudly
        // rather than return a partial term that LOOKS complete.
        if (!meta || typeof meta.total !== 'number') {
          throw new Error(
            'Assessment list response is missing page metadata; refusing to release a partially-loaded term.'
          );
        }
        return { data: data.data ?? [], meta };
      },
      { resource: 'Term assessment release list' }
    );
  },

  async getGradeStats(
    _tenantId: string,
    termId: string
  ): Promise<{ assessment_id: string; entered_count: number }[]> {
    // tenant_id is derived server-side from the JWT — never sent by the client.
    // INV-TRUTH-001: preserve a genuine empty response, but never translate a
    // rejected stats read into zero entered grades for every assessment.
    const { data } = await backendApi.get<{ assessment_id: string; entered_count: number }[]>(
      '/grades/stats',
      { params: { termId } }
    );
    return data ?? [];
  },

  async getTotalActiveStudents(_tenantId: string): Promise<number> {
    // tenant_id is derived server-side from the JWT — never sent by the client.
    const { data } = await backendApi.get<{ count: number }>('/students/count', {
      params: { enrollment_status: 'active' },
    });
    return data?.count || 0;
  },

  async publishAssessments(_tenantId: string, assessmentIds: string[]): Promise<void> {
    // tenant_id is derived server-side from the JWT. PublishAssessmentsDto whitelists
    // ONLY `assessmentIds`; sending `tenantId` trips forbidNonWhitelisted → 400.
    // The DTO also caps the array at 100, so a whole-term release (now that the
    // list is no longer truncated at 100) has to go out in batches — one
    // oversized request would 400 and release NOTHING.
    let released = 0;
    for (let i = 0; i < assessmentIds.length; i += PUBLISH_ASSESSMENTS_BATCH_SIZE) {
      const batch = assessmentIds.slice(i, i + PUBLISH_ASSESSMENTS_BATCH_SIZE);
      try {
        await backendApi.patch('/grades/assessments/publish', {
          assessmentIds: batch,
        });
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        // Partial application must be reported, never swallowed as success.
        throw new Error(
          released === 0
            ? reason
            : `released ${released} of ${assessmentIds.length} assessments before failing — ${reason}`
        );
      }
      released += batch.length;
    }
  },
};
