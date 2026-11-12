import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import BusinessIcon from "@mui/icons-material/Business";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import FavoriteIcon from "@mui/icons-material/Favorite";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";

import PlaceIcon from "@mui/icons-material/Place";
import SchoolIcon from "@mui/icons-material/School";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { CreateAlumniEventDialog } from "@/pages/alumni/AlumniDialogs";
import { formatDbDate } from "@/lib/db-calendar-date";
import { useAlumniStats, useAlumniEvents } from "@/hooks/useAlumni";
import { useAlumniDonationStats } from "@/hooks/queries/useDocumentsAlumni";
import type { AlumniEvent } from "@/lib/api/alumni";
import { LegacyClaimsPanel } from "@/pages/alumni/contributions/LegacyClaimsPanel";
import { ledgerTotalText, unprovedText } from "@/pages/alumni/contributions/LedgerDonationTotal";
import { AlumniDirectorySearch } from "@/pages/alumni/directory/AlumniDirectorySearch";

import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";
import { AlumniOutcomeTilesSection } from "@/pages/alumni/outcomes/AlumniOutcomeTilesSection";

export default function AlumniDashboard() {
  const [activeTab, setActiveTab] = useState("directory");
  const [isEventDialogOpen, setIsEventDialogOpen] = useState(false);

  const { data: stats, isLoading, error: statsError, refetch: refetchStats } = useAlumniStats();
  const { data: events, error: eventsError, refetch: refetchEvents } = useAlumniEvents();
  // Feature 44 (US-44.3, SC-003): totals only from finance-ledger settlements.
  // A denied or failed totals read (capability not granted) is shown on its own
  // tile, never as zero and never as a whole-page failure.
  const { data: donationStats, error: donationsError } = useAlumniDonationStats();
  // INV-TRUTH-001: rejected alumni reads are not zero alumni/donations and do
  // not prove that the event, directory, or donation histories are empty.
  const readError = statsError || eventsError;
  if (readError) return <ErrorState error={readError} retry={() => void Promise.all([refetchStats(), refetchEvents()])} />;


  // Per-currency totals from the finance ledger, never summed across
  // currencies; typed legacy amounts are not counted (reported as unproved).
  const unproved = unprovedText(donationStats);

  // Feature 49 FR-002: these are administrative record counts, labelled
  // "Records" (never "Outcomes"), and an absent count is "Not reported",
  // never a zero placeholder.
  const recordCount = (n: number | null | undefined): number | string =>
    typeof n === "number" && Number.isFinite(n) ? n : "Not reported";
  const statCards = [
    { label: "Alumni records", value: recordCount(stats?.totalAlumni), icon: SchoolIcon, color: "info.main" },
    { label: "Graduation class records", value: recordCount(stats?.graduationYearBreakdown?.length), icon: CalendarTodayIcon, color: "success.main" },
    { label: "Upcoming event records", value: recordCount(stats?.upcomingEvents), icon: PeopleIcon, color: "secondary.main" },
    { label: "Donation records (total)", value: donationsError ? "Total unavailable" : ledgerTotalText(donationStats), icon: FavoriteIcon, color: "error.main" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div><Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Alumni Dashboard</Box><Box component="p" sx={{ color: 'text.secondary' }}>Alumni relations and engagement</Box></div>
        <Box sx={{ display: 'flex', gap: 1 }}><Button variant="outline" onClick={() => setActiveTab("outreach")}><MailIcon sx={{ mr: 1, height: 16, width: 16 }} />Newsletter</Button><Button onClick={() => setIsEventDialogOpen(true)}><AddIcon sx={{ mr: 1, height: 16, width: 16 }} />Create Event</Button></Box>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>{statCards.map((stat) => (<Card key={stat.label}><CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle><stat.icon sx={{ fontSize: 16, color: stat.color }} /></CardHeader><CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{isLoading ? "..." : typeof stat.value === "number" ? stat.value : stat.value}</Box></CardContent></Card>))}</Box>

      <AlumniOutcomeTilesSection />

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList><TabsTrigger value="directory">Directory</TabsTrigger><TabsTrigger value="events">Events</TabsTrigger><TabsTrigger value="donations">Donations</TabsTrigger><TabsTrigger value="outreach">Outreach</TabsTrigger></TabsList>

        {/* Feature 45 FR-001/FR-002/US-45.1: the legacy free-text GET /alumni
            search is deprecated for directory use (404 RELEASE.OPERATION.DISABLED);
            the directory is the grant-bound GET /alumni/directory operation. */}
        <TabsContent value="directory">
          <Card><CardHeader><CardTitle><SchoolIcon sx={{ display: 'inline', height: 20, width: 20, mr: 1 }} />Alumni Directory</CardTitle></CardHeader>
            <CardContent><AlumniDirectorySearch embedded /></CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="events">
          <Card><CardHeader><CardTitle><CalendarTodayIcon sx={{ display: 'inline', height: 20, width: 20, mr: 1 }} />Upcoming Events</CardTitle></CardHeader>
            <CardContent>{events?.length ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>{events.map((event: AlumniEvent) => (<Box key={event.id} sx={{ display: 'flex', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}><div><Box component="h4" sx={{ fontWeight: 500 }}>{event.title}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{formatDbDate(event.event_date, "PPP")}</Box>{event.location && <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}><PlaceIcon sx={{ display: 'inline', height: 12, width: 12 }} /> {event.location}</Box>}</div></Box>))}</Box>) : <Box sx={{ textAlign: 'center', py: 4 }}><CalendarTodayIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>No events</p><Button sx={{ mt: 1 }} onClick={() => setIsEventDialogOpen(true)}>Create Event</Button></Box>}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="donations">
          <Card><CardHeader><CardTitle><FavoriteIcon sx={{ display: 'inline', height: 20, width: 20, mr: 1, color: 'error.main' }} />Unverified donation claims</CardTitle></CardHeader>
            <CardContent>{unproved && <Box component="p" sx={{ mb: 2, fontSize: '0.875rem', color: 'text.secondary' }}>{unproved}</Box>}<LegacyClaimsPanel /></CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="outreach">
          <Card><CardHeader><CardTitle>Outreach</CardTitle></CardHeader>
            <CardContent><Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}><Button variant="outline" disabled title="Outreach tooling coming soon" aria-label="Email Campaign (coming soon)" sx={{ height: 80, flexDirection: 'column' }}><MailIcon sx={{ height: 24, width: 24, mb: 1 }} />Email Campaign</Button><Button variant="outline" disabled title="Outreach tooling coming soon" aria-label="Career Network (coming soon)" sx={{ height: 80, flexDirection: 'column' }}><BusinessIcon sx={{ height: 24, width: 24, mb: 1 }} />Career Network</Button><Button variant="outline" disabled title="Outreach tooling coming soon" aria-label="Mentorship (coming soon)" sx={{ height: 80, flexDirection: 'column' }}><PeopleIcon sx={{ height: 24, width: 24, mb: 1 }} />Mentorship</Button></Box></CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <CreateAlumniEventDialog open={isEventDialogOpen} onOpenChange={setIsEventDialogOpen} />
    </Box>
  );
}
