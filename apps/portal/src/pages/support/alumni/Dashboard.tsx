import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import BusinessIcon from "@mui/icons-material/Business";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import FavoriteIcon from "@mui/icons-material/Favorite";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";

import PlaceIcon from "@mui/icons-material/Place";
import SchoolIcon from "@mui/icons-material/School";
import SearchIcon from "@mui/icons-material/Search";
import WorkIcon from "@mui/icons-material/Work";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { formatDbDate } from "@/lib/db-calendar-date";
import { useAlumniStats, useAlumniDirectory, useAlumniEvents, useAlumniDonations, useCreateAlumniEvent } from "@/hooks/useAlumni";
import type { Alumni, AlumniEvent, AlumniDonation } from "@/lib/api/alumni";

import { Box } from "@mui/material";
import { formatStoredFeeMoney } from "@/lib/fee-currency";
import { formatCurrency as formatMoneyByCode } from "@/lib/utils";
import { ErrorState } from "@/components/shared/ErrorState";
import { AlumniOutcomeTilesSection } from "@/pages/alumni/outcomes/AlumniOutcomeTilesSection";

export default function AlumniDashboard() {
  const [activeTab, setActiveTab] = useState("directory");
  const [searchTerm, setSearchTerm] = useState("");
  const [isEventDialogOpen, setIsEventDialogOpen] = useState(false);
  const [newEvent, setNewEvent] = useState({ title: "", date: "", location: "", description: "" });

  const { data: stats, isLoading, error: statsError, refetch: refetchStats } = useAlumniStats();
  const { data: alumni, isLoading: alumniLoading, error: alumniError, refetch: refetchAlumni } = useAlumniDirectory(searchTerm);
  const { data: events, error: eventsError, refetch: refetchEvents } = useAlumniEvents();
  const { data: donations, error: donationsError, refetch: refetchDonations } = useAlumniDonations();
  const createEventMutation = useCreateAlumniEvent();
  // INV-TRUTH-001: rejected alumni reads are not zero alumni/donations and do
  // not prove that the event, directory, or donation histories are empty.
  const readError = statsError || alumniError || eventsError || donationsError;
  if (readError) return <ErrorState error={readError} retry={() => void Promise.all([refetchStats(), refetchAlumni(), refetchEvents(), refetchDonations()])} />;


  const handleCreate = () => { createEventMutation.mutate(newEvent, { onSuccess: () => { setIsEventDialogOpen(false); setNewEvent({ title: "", date: "", location: "", description: "" }); } }); };
  // Donations are recorded per row in their own currency. The backend returns
  // `totalContributionAmount: null` on purpose when more than one denomination
  // exists — there is no single number that means anything then — so the total
  // is rendered from the per-currency breakdown rather than coerced to 0 and
  // stamped "KSh".
  const donationTotal = (): string => {
    if (!stats) return "…";
    const groups = stats.contributionAmountsByCurrency ?? [];
    if (stats.mixedCurrency && groups.length > 0) {
      return groups
        .map((g) => formatStoredFeeMoney(g.amount, g.currency))
        .join(" + ");
    }
    if (stats.totalContributionAmount == null) return "Amount unavailable";
    // Never stamp a currency the backend did not report (feature 49 FR-002).
    if (!stats.contributionCurrency) return "Currency not reported";
    return formatMoneyByCode(
      stats.totalContributionAmount,
      stats.contributionCurrency,
    );
  };

  // Feature 49 FR-002: these are administrative record counts, labelled
  // "Records" (never "Outcomes"), and an absent count is "Not reported",
  // never a zero placeholder.
  const recordCount = (n: number | null | undefined): number | string =>
    typeof n === "number" && Number.isFinite(n) ? n : "Not reported";
  const statCards = [
    { label: "Alumni records", value: recordCount(stats?.totalAlumni), icon: SchoolIcon, color: "info.main" },
    { label: "Graduation class records", value: recordCount(stats?.graduationYearBreakdown?.length), icon: CalendarTodayIcon, color: "success.main" },
    { label: "Upcoming event records", value: recordCount(stats?.upcomingEvents), icon: PeopleIcon, color: "secondary.main" },
    { label: "Donation records (total)", value: donationTotal(), icon: FavoriteIcon, color: "error.main" },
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

        <TabsContent value="directory">
          <Card><CardHeader><Box sx={{ display: 'flex', justifyContent: 'space-between' }}><div><CardTitle><SchoolIcon sx={{ display: 'inline', height: 20, width: 20, mr: 1 }} />Alumni Directory</CardTitle></div><Box sx={{ position: 'relative' }}><SearchIcon sx={{ position: 'absolute', left: 8, top: 10, fontSize: 16, color: 'text.secondary' }} /><Input placeholder="Search..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} sx={{ pl: 4, width: 288 }} /></Box></Box></CardHeader>
            <CardContent>{alumniLoading ? <p>Loading...</p> : alumni?.length ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>{alumni.map((alum: Alumni) => (<Box key={alum.id} sx={{ display: 'flex', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}><div>{/* full_name is nullable on the alumni table and no write path sets it,
    so this used to be the only thing renderable — lib/api/alumni-mapper
    now derives it from the joined student identity. */}
<Box component="h4" sx={{ fontWeight: 500 }}>{alum.full_name || `Alumni #${alum.id.slice(0, 8)}`}</Box><Badge variant="outline">Class of {alum.graduation_year}</Badge>{alum.current_occupation && <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}><WorkIcon sx={{ display: 'inline', height: 12, width: 12, mr: 0.5 }} />{alum.current_occupation} at {alum.current_company}</Box>}</div><Button size="sm" variant="outline" disabled title="Alumni profiles coming soon" aria-label="View alumni profile (coming soon)">View</Button></Box>))}</Box>) : <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><SchoolIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>No alumni found</p></Box>}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="events">
          <Card><CardHeader><CardTitle><CalendarTodayIcon sx={{ display: 'inline', height: 20, width: 20, mr: 1 }} />Upcoming Events</CardTitle></CardHeader>
            <CardContent>{events?.length ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>{events.map((event: AlumniEvent) => (<Box key={event.id} sx={{ display: 'flex', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}><div><Box component="h4" sx={{ fontWeight: 500 }}>{event.title}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{formatDbDate(event.event_date, "PPP")}</Box>{event.location && <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}><PlaceIcon sx={{ display: 'inline', height: 12, width: 12 }} /> {event.location}</Box>}</div></Box>))}</Box>) : <Box sx={{ textAlign: 'center', py: 4 }}><CalendarTodayIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>No events</p><Button sx={{ mt: 1 }} onClick={() => setIsEventDialogOpen(true)}>Create Event</Button></Box>}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="donations">
          <Card><CardHeader><CardTitle><FavoriteIcon sx={{ display: 'inline', height: 20, width: 20, mr: 1, color: 'error.main' }} />Recent Donations</CardTitle></CardHeader>
            <CardContent>{donations?.length ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>{donations.map((d: AlumniDonation) => (<Box key={d.id} sx={{ display: 'flex', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}><div><Box component="p" sx={{ fontWeight: 500 }}>{d.purpose || "General Fund"}</Box></div><Box component="p" sx={{ fontWeight: 700, color: 'success.main' }}>{formatStoredFeeMoney(d.amount, d.currency)}</Box></Box>))}</Box>) : <Box sx={{ textAlign: 'center', py: 4 }}><FavoriteIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>No donations yet</p></Box>}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="outreach">
          <Card><CardHeader><CardTitle>Outreach</CardTitle></CardHeader>
            <CardContent><Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}><Button variant="outline" disabled title="Outreach tooling coming soon" aria-label="Email Campaign (coming soon)" sx={{ height: 80, flexDirection: 'column' }}><MailIcon sx={{ height: 24, width: 24, mb: 1 }} />Email Campaign</Button><Button variant="outline" disabled title="Outreach tooling coming soon" aria-label="Career Network (coming soon)" sx={{ height: 80, flexDirection: 'column' }}><BusinessIcon sx={{ height: 24, width: 24, mb: 1 }} />Career Network</Button><Button variant="outline" disabled title="Outreach tooling coming soon" aria-label="Mentorship (coming soon)" sx={{ height: 80, flexDirection: 'column' }}><PeopleIcon sx={{ height: 24, width: 24, mb: 1 }} />Mentorship</Button></Box></CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isEventDialogOpen} onOpenChange={setIsEventDialogOpen}>
        <DialogContent><DialogHeader><DialogTitle>Create Alumni Event</DialogTitle></DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Input placeholder="Event title" value={newEvent.title} onChange={(e) => setNewEvent({...newEvent, title: e.target.value})} />
            <Input type="date" required value={newEvent.date} onChange={(e) => setNewEvent({...newEvent, date: e.target.value})} />
            <Input placeholder="Location" value={newEvent.location} onChange={(e) => setNewEvent({...newEvent, location: e.target.value})} />
          </Box>
          <DialogFooter><Button variant="outline" onClick={() => setIsEventDialogOpen(false)}>Cancel</Button><Button onClick={handleCreate} disabled={createEventMutation.isPending || !newEvent.title || !newEvent.date}>{createEventMutation.isPending ? "Creating..." : "Create"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
