/**
 * Alumni Dashboard Hooks
 * Wraps existing alumni API with React Query for dashboard
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as alumniApi from '@/lib/api/alumni';
import { backendApi } from '@/lib/api/backendApi';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { tenantToday } from '@/lib/date/tenant-day';
import type { AlumniEventDraftInput } from '@/lib/api/alumni-event-setup';

export interface AlumniOverview {
  totalAlumni: number;
  activeAlumni: number;
  totalContributions: number;
  /**
   * Compatibility scalar. The backend sets it to `null` ON PURPOSE when
   * contributions exist in MORE THAN ONE currency, because there is no single
   * number that means anything then (alumni-events-stats.helper.ts). Coercing
   * that null with `|| 0` renders a confident "0" over real money.
   */
  totalContributionAmount: string | null;
  /** Unit of `totalContributionAmount`; null when mixed or empty. */
  contributionCurrency: string | null;
  /** True when contributions span more than one denomination. */
  mixedCurrency: boolean;
  /** The per-denomination breakdown — the only complete answer when mixed. */
  contributionAmountsByCurrency: Array<{
    currency: string | null;
    amount: string;
    count: number;
  }>;
  upcomingEvents: number;
  graduationYearBreakdown: Array<{ graduation_year: number | null }>;
}

export function useAlumniStats() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ['alumni-stats', profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error('No tenant');
      // GET /alumni/stats/overview returns the totalAlumni/upcomingEvents/
      // totalContributionAmount the dashboard cards read — /alumni/statistics
      // (total/byDecade) has none of those keys, so cards rendered permanent 0.
      const { data } = await backendApi.get<AlumniOverview>('/alumni/stats/overview');
      return data;
    },
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000, // 10 minutes - stats don't change frequently
    retry: 2,
  });
}

export function useAlumni(filters?: { search?: string; graduationYear?: number; limit?: number }) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ['alumni', profile?.tenant_id, filters],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error('No tenant');
      return alumniApi.fetchAlumni({
        search: filters?.search,
        graduationYear: filters?.graduationYear,
        limit: filters?.limit ?? 50,
      });
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 2,
  });
}

export function useCreateAlumni() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    // Body must match the backend CreateAlumniDto exactly (ValidationPipe runs
    // whitelist + forbidNonWhitelisted): student_id (required UUID FK) and
    // graduation_year (required int) plus the only accepted extras
    // current_email/current_phone/is_contactable. tenant_id is injected by the
    // controller from the JWT — never send it from the client.
    mutationFn: async (input: {
      student_id: string;
      graduation_year: number;
      current_email?: string;
      current_phone?: string;
      is_contactable?: boolean;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

      await requirePermission(profile.id, 'create', 'alumni');

      const result = await alumniApi.createAlumni(input);
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'alumni.created',
        entityType: 'alumni',
        entityId: result?.id,
      });
      return result;
    },
    onSuccess: () => {
      toast.success('Alumni record created');
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['alumni'] }),
        queryClient.invalidateQueries({ queryKey: ['alumni-stats'] }),
      ]);
    },
    onError: (error: Error) => toast.error(`Failed: ${error.message}`),
  });
}

export function useAlumniDirectory(searchTerm?: string, limit = 50) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ['alumni-directory', profile?.tenant_id, searchTerm, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error('No tenant');
      return alumniApi.fetchAlumni({ search: searchTerm, limit });
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 2,
  });
}

// Feature 46: GET /alumni/events is one keyset page (<= 100). "Upcoming" is the
// school-local today in the tenant zone; with no zone configured no date filter
// is applied rather than guessing one from the browser.
export function useAlumniEvents(limit = 10) {
  const { profile } = useAuth();
  const { locale, isLoading: configLoading } = useTenantConfig();
  const timezone = locale?.timezone || undefined;
  const fromDate = timezone ? tenantToday(timezone) : undefined;
  const pageSize = Math.min(Math.max(Math.trunc(limit), 1), 100);
  return useQuery({
    queryKey: ['alumni-events', profile?.tenant_id, fromDate, pageSize],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error('No tenant');
      return alumniApi.fetchAlumniEvents({ upcoming: true, fromDate, limit: pageSize });
    },
    enabled: !!profile?.tenant_id && !configLoading,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 2,
  });
}

/** The legacy shape (date only, free-text place) that feature 46 refuses. */
interface LegacyAlumniEventInput {
  title: string;
  date: string;
  location?: string;
  description?: string;
}

export type CreateAlumniEventHookInput =
  | (AlumniEventDraftInput & { intent_id?: string })
  | LegacyAlumniEventInput;

function isDraftInput(input: CreateAlumniEventHookInput): input is AlumniEventDraftInput & { intent_id?: string } {
  return 'organization_id' in input && 'event_type' in input;
}

export const LEGACY_EVENT_INPUT_REFUSED =
  'Alumni events now need a start and end time in the school time zone and a confirmed venue. Use the alumni event editor.';

export function useCreateAlumniEvent() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    // Feature 46: only the versioned draft contract reaches POST /alumni/events.
    // A date-only event with a free-text place is refused here, before any
    // request, because the backend refuses both (FR-001, FR-002).
    mutationFn: async (input: CreateAlumniEventHookInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
      if (!isDraftInput(input)) throw new Error(LEGACY_EVENT_INPUT_REFUSED);

      await requirePermission(profile.id, 'create', 'alumni_event');

      const result = await alumniApi.createAlumniEvent(input, profile.id);
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'alumni_event.created',
        entityType: 'alumni_event',
        entityId: result?.id,
      });
      return result;
    },
    onSuccess: () => {
      toast.success('Event draft created');
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['alumni-events'] }),
        queryClient.invalidateQueries({ queryKey: ['alumni-stats'] }),
      ]);
    },
    onError: (error: Error) => toast.error(`Failed: ${error.message}`),
  });
}

export function useAlumniDonations(_limit = 10) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ['alumni-donations', profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error('No tenant');
      return alumniApi.fetchAlumniDonations({});
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 2,
  });
}
