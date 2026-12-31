/**
 * Alumni Manager
 * View and manage alumni records and events
 */

import SchoolIcon from "@mui/icons-material/School";
import { ErrorState } from "@/components/shared/ErrorState";
import PeopleIcon from "@mui/icons-material/People";
import EventIcon from "@mui/icons-material/Event";
import WorkIcon from "@mui/icons-material/Work";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAlumniEvents, useAlumniStats } from "@/hooks/useAlumni";
import { AlumniDirectorySearch } from "./directory/AlumniDirectorySearch";
import { formatDbDate } from "@/lib/db-calendar-date";

import Box from "@mui/material/Box";
import { formatStoredFeeMoney } from "@/lib/fee-currency";
import type { AlumniOverview } from "@/hooks/useAlumni";
import { lazy, Suspense, useState } from "react";
import { AlumniJobsPanel } from "@/pages/alumni/jobs";
import { AlumniCommunityTab, AlumniNewsletterTab } from "@/pages/alumni/community";
import { CommunicationPreferencesPanel } from "@/pages/alumni/preferences";
import AlumniOutcomeSection from "./AlumniOutcomeSection";

const MyConsentPanel = lazy(() => import("./self/MyConsentPanel"));
const RestrictedFundsPanel = lazy(() => import("./funds/RestrictedFundsPanel"));
const EvidencePanel = lazy(() => import("./evidence/EvidencePanel"));

interface Event { id: string; title: string; event_date: string; location?: string; }

export default function AlumniManager() {
  const { data: events, isLoading: eventsLoading, error: eventsError, refetch: refetchEvents } = useAlumniEvents();
  const { data: stats, error: statsError, refetch: refetchStats } = useAlumniStats();
  // Controlled tab: the Jobs, Newsletter and Community panels mount (and fetch)
  // only when their tab is open, so the directory view costs no extra requests.
  const [tab, setTab] = useState("alumni");

  const isLoading = eventsLoading;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  const error = eventsError || statsError;
  // INV-TRUTH-001: failed alumni/statistics reads are unavailable, not zero alumni.
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => { void Promise.all([refetchEvents(), refetchStats()]); }}
      />
    );
  }
  const typedEvents = (events || []) as Event[];
  const typedStats: AlumniOverview = stats ?? {
    totalAlumni: 0,
    activeAlumni: 0,
    totalContributions: 0,
    totalContributionAmount: "0.00",
    contributionCurrency: null,
    mixedCurrency: false,
    contributionAmountsByCurrency: [],
    upcomingEvents: 0,
    graduationYearBreakdown: [],
  };

  // The backend sets totalContributionAmount to `null` ON PURPOSE when gifts
  // span more than one denomination (alumni-events-stats.helper.ts). `(null ||
  // 0)` printed a confident "$0" over real money — and the "$" was wrong even
  // in the single-currency case, because the server states the unit.
  const contributionsTotal = (): string => {
    const buckets = typedStats.contributionAmountsByCurrency ?? [];
    if (typedStats.totalContributionAmount == null) {
      return buckets.length > 0
        ? buckets.map((b) => formatStoredFeeMoney(b.amount, b.currency)).join(" + ")
        : "Amount unavailable";
    }
    return formatStoredFeeMoney(
      typedStats.totalContributionAmount,
      typedStats.contributionCurrency,
    );
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Alumni Manager" description="View and manage alumni records and events" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Alumni</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedStats.totalAlumni}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedStats.activeAlumni}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Events</CardTitle>
            <EventIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedStats.upcomingEvents || typedEvents.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Contributions</CardTitle>
            <WorkIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{contributionsTotal()}</Box></CardContent>
        </Card>
      </Box>

      {/* Feature 48 FR-001 / US-48.1: capability-gated graduation outcome panel. */}
      <AlumniOutcomeSection />

      <Tabs value={tab} onValueChange={setTab} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList>
          <TabsTrigger value="alumni">Alumni</TabsTrigger>
          <TabsTrigger value="events">Events</TabsTrigger>
          <TabsTrigger value="jobs">Jobs</TabsTrigger>
          <TabsTrigger value="newsletter">Newsletter</TabsTrigger>
          <TabsTrigger value="community">Community</TabsTrigger>
          <TabsTrigger value="preferences">Preferences</TabsTrigger>
          <TabsTrigger value="consent">My consent</TabsTrigger>
          <TabsTrigger value="funds">Restricted funds</TabsTrigger>
          <TabsTrigger value="evidence">Evidence</TabsTrigger>
        </TabsList>

        {/* Feature 45 (FR-001..FR-004): the grant-bound directory replaces the
            legacy GET /alumni table, which listed every alumnus with their
            current_email (a contact point; FR-002). */}
        <TabsContent value="alumni">
          <Card>
            <CardContent sx={{ pt: 3 }}>
              <AlumniDirectorySearch embedded />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="events">
          <Card>
            <CardHeader><CardTitle>Alumni Events</CardTitle><CardDescription>{typedEvents.length} events</CardDescription></CardHeader>
            <CardContent>
              {typedEvents.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Title</TableHead><TableHead>Location</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedEvents.slice(0, 20).map((event) => (
                      <TableRow key={event.id}>
                        <TableCell>{formatDbDate(event.event_date, "MMM d, yyyy")}</TableCell>
                        <TableCell sx={{ fontWeight: 500 }}>{event.title}</TableCell>
                        <TableCell>{event.location || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No events</Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="jobs">{tab === "jobs" && <AlumniJobsPanel />}</TabsContent>
        <TabsContent value="newsletter">{tab === "newsletter" && <AlumniNewsletterTab />}</TabsContent>
        <TabsContent value="community">{tab === "community" && <AlumniCommunityTab />}</TabsContent>
        <TabsContent value="preferences">{tab === "preferences" && <CommunicationPreferencesPanel />}</TabsContent>
        <Suspense fallback={<Box role="status">Loading…</Box>}>
          <TabsContent value="consent">{tab === "consent" && <MyConsentPanel />}</TabsContent>
          <TabsContent value="funds">{tab === "funds" && <RestrictedFundsPanel />}</TabsContent>
          <TabsContent value="evidence">{tab === "evidence" && <EvidencePanel />}</TabsContent>
        </Suspense>
      </Tabs>
    </Box>
  );
}
