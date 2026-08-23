import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import AssignmentIcon from "@mui/icons-material/Assignment";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import PeopleIcon from "@mui/icons-material/People";
import PlaceIcon from "@mui/icons-material/Place";
import TimelineIcon from "@mui/icons-material/Timeline";
import TimerIcon from "@mui/icons-material/Timer";
import MilitaryTechIcon from "@mui/icons-material/MilitaryTech";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { useSportsStats, useSportsTeams, useSportsEvents, useCreateSportsEvent, SportsTeam, SportsEvent, CreateEventInput } from "@/hooks/useSports";
import { SportsLoadError, TrainingWeekPanel } from "./TrainingWeekPanel";

import Box from "@mui/material/Box";
import { ErrorState } from "@/components/shared/ErrorState";

export default function SportsCoachDashboard() {

  const [activeTab, setActiveTab] = useState("teams");
  const [isEventDialogOpen, setIsEventDialogOpen] = useState(false);
  const [newEvent, setNewEvent] = useState<CreateEventInput>({ teamId: "", eventType: "match", opponent: "", venue: "", date: "", notes: "" });

  const { data: stats, isLoading, error: statsError, refetch: refetchStats } = useSportsStats();
  const { data: teams, isLoading: teamsLoading, error: teamsError, refetch: refetchTeams } = useSportsTeams();
  const { data: events, isLoading: eventsLoading, isError: eventsFailed, refetch: refetchEvents } = useSportsEvents(true);
  const { data: results, isError: resultsFailed, refetch: refetchResults } = useSportsEvents(false, 10);

  const createEventMutation = useCreateSportsEvent();
  // INV-TRUTH-001: stats/team outages are not zero athletes or proof that no
  // teams are configured. Fixture/result errors remain isolated per panel.
  const readError = statsError || teamsError;
  if (readError) return <ErrorState error={readError} retry={() => void Promise.all([refetchStats(), refetchTeams()])} />;


  const handleCreate = () => { createEventMutation.mutate(newEvent, { onSuccess: () => { setIsEventDialogOpen(false); setNewEvent({ teamId: "", eventType: "match", opponent: "", venue: "", date: "", notes: "" }); } }); };

  const getResultBadge = (result: string) => { switch (result) { case "win": return <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Won</Badge>; case "loss": return <Badge sx={{ bgcolor: 'error.light', color: 'error.main' }}>Lost</Badge>; case "draw": return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>Draw</Badge>; default: return <Badge variant="secondary">{result}</Badge>; } };

  const statCards = [
    { label: "Active Teams", value: stats?.teams || 0, icon: PeopleIcon, color: "info.main" },
    { label: "Athletes", value: stats?.athletes || 0, icon: TimelineIcon, color: "success.main" },
    { label: "Upcoming Events", value: stats?.upcomingEvents || 0, icon: CalendarTodayIcon, color: "secondary.main" },
    { label: "Season Wins", value: stats?.recentWins || 0, icon: EmojiEventsIcon, color: "warning.main" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div><Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, letterSpacing: '-0.015em' }}>Sports Coach Dashboard</Box><Box component="p" sx={{ color: 'text.secondary' }}>Teams, fixtures, training schedules, and performance tracking</Box></div>
        <Box sx={{ display: 'flex', gap: 1 }}><Button variant="outline" onClick={() => setActiveTab("training")}><AssignmentIcon sx={{ mr: 1, height: 16, width: 16 }} />Training Plan</Button><Button onClick={() => setIsEventDialogOpen(true)}><AddIcon sx={{ mr: 1, height: 16, width: 16 }} />Schedule Event</Button></Box>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(4, 1fr)' } }}>{statCards.map((stat) => (<Card key={stat.label}><CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle><stat.icon sx={{ fontSize: 16, color: stat.color }} /></CardHeader><CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{isLoading ? "..." : stat.value.toLocaleString()}</Box></CardContent></Card>))}</Box>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList><TabsTrigger value="teams">Teams</TabsTrigger><TabsTrigger value="fixtures">Fixtures</TabsTrigger><TabsTrigger value="results">Results</TabsTrigger><TabsTrigger value="training">Training</TabsTrigger></TabsList>

        <TabsContent value="teams" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><PeopleIcon sx={{ height: 20, width: 20 }} />Sports Teams</CardTitle><CardDescription>Manage school teams and rosters</CardDescription></CardHeader>
            <CardContent>{teamsLoading ? (<p>Loading teams...</p>) : teams && teams.length > 0 ? (<Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>{teams.map((team: SportsTeam) => { const activeMembers = team.sports_team_members?.filter((m) => m.status === "active").length || 0; return (<Box key={team.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}><Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}><div><Box component="h4" sx={{ fontWeight: 500 }}>{team.name}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textTransform: 'capitalize' }}>{team.sport} • {team.category}</Box></div><Badge variant="outline">{activeMembers} athletes</Badge></Box><Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}><Button size="sm" variant="outline" disabled title="Roster management coming soon" aria-label="Roster (coming soon)" sx={{ flex: 1 }}>Roster</Button><Button size="sm" variant="outline" onClick={() => setActiveTab("fixtures")} sx={{ flex: 1 }}>Schedule</Button></Box></Box>); })}</Box>) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>No teams configured</p><Button sx={{ mt: 1 }} disabled title="Team setup coming soon" aria-label="Create Team (coming soon)">Create Team</Button></Box>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fixtures">
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><CalendarTodayIcon sx={{ height: 20, width: 20 }} />Upcoming Fixtures</CardTitle><CardDescription>Scheduled matches and competitions</CardDescription></CardHeader>
            <CardContent>{eventsFailed ? (<SportsLoadError testId="fixtures-error" title="Fixtures unavailable" message="Upcoming fixtures could not be loaded. This is not an empty fixture list — retry to see the real schedule." onRetry={refetchEvents} />) : events && events.length > 0 ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>{events.map((event: SportsEvent) => (<Box key={event.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}><div><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Box component="h4" sx={{ fontWeight: 500 }}>{event.sports_teams?.name}</Box><Box component="span" sx={{ color: 'text.secondary' }}>vs</Box><Box component="span" sx={{ fontWeight: 500 }}>{event.opponent || "TBD"}</Box></Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{event.sports_teams?.sport} • {event.event_type}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}><PlaceIcon sx={{ height: 12, width: 12 }} />{event.venue || "Venue TBD"}</Box></div><Box sx={{ textAlign: 'right' }}><Box component="p" sx={{ fontWeight: 500 }}>{format(new Date(event.event_date), "EEE, MMM d")}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{format(new Date(event.event_date), "h:mm a")}</Box></Box></Box>))}</Box>) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><CalendarTodayIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>No upcoming fixtures</p><Button sx={{ mt: 1 }} onClick={() => setIsEventDialogOpen(true)}>Schedule Match</Button></Box>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="results">
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><EmojiEventsIcon sx={{ height: 20, width: 20 }} />Recent Results</CardTitle><CardDescription>Match outcomes and scores</CardDescription></CardHeader>
            <CardContent>{resultsFailed ? (<SportsLoadError testId="results-error" title="Results unavailable" message="Recorded results could not be loaded. This is not an empty record — retry to see the real results." onRetry={refetchResults} />) : results && results.length > 0 ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>{results.map((result: SportsEvent) => (<Box key={result.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}><div><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Box component="h4" sx={{ fontWeight: 500 }}>{result.sports_teams?.name}</Box><Box component="span" sx={{ color: 'text.secondary' }}>vs</Box><span>{result.opponent}</span></Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{format(new Date(result.event_date), "PP")} • {result.event_type}</Box></div><Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>{result.score_for !== null && result.score_against !== null && (<Box component="span" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>{result.score_for} - {result.score_against}</Box>)}{result.result && getResultBadge(result.result)}</Box></Box>))}</Box>) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><EmojiEventsIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>No results recorded yet</p></Box>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="training">
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><GpsFixedIcon sx={{ height: 20, width: 20 }} />Training Management</CardTitle><CardDescription>Practice schedules and drills</CardDescription></CardHeader>
            <CardContent><Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}><Button variant="outline" disabled title="Training tooling coming soon" aria-label="Training Schedule (coming soon)" sx={{ height: 80, flexDirection: 'column' }}><TimerIcon sx={{ height: 24, width: 24, mb: 1 }} />Training Schedule</Button><Button variant="outline" disabled title="Training tooling coming soon" aria-label="Fitness Tests (coming soon)" sx={{ height: 80, flexDirection: 'column' }}><TimelineIcon sx={{ height: 24, width: 24, mb: 1 }} />Fitness Tests</Button><Button variant="outline" disabled title="Training tooling coming soon" aria-label="Player Stats (coming soon)" sx={{ height: 80, flexDirection: 'column' }}><MilitaryTechIcon sx={{ height: 24, width: 24, mb: 1 }} />Player Stats</Button></Box><TrainingWeekPanel events={events} isLoading={eventsLoading} isError={eventsFailed} onRetry={refetchEvents} /></CardContent>

          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isEventDialogOpen} onOpenChange={setIsEventDialogOpen}>
        <DialogContent><DialogHeader><DialogTitle>Schedule Sports Event</DialogTitle><DialogDescription>Add a match, competition, or tournament</DialogDescription></DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div><label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Team</label><Select value={newEvent.teamId} onValueChange={(value) => setNewEvent({ ...newEvent, teamId: value })}><SelectTrigger sx={{ mt: 0.5 }}><SelectValue placeholder="Select team" /></SelectTrigger><SelectContent>{teams?.map((team: SportsTeam) => (<SelectItem key={team.id} value={team.id}>{team.name} ({team.sport})</SelectItem>))}</SelectContent></Select></div>
            <div><label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Event Type</label><Select value={newEvent.eventType} onValueChange={(value) => setNewEvent({ ...newEvent, eventType: value })}><SelectTrigger sx={{ mt: 0.5 }}><SelectValue placeholder="Select type" /></SelectTrigger><SelectContent><SelectItem value="match">Regular Match</SelectItem><SelectItem value="friendly">Friendly</SelectItem><SelectItem value="tournament">Tournament</SelectItem><SelectItem value="championship">Championship</SelectItem><SelectItem value="practice">Practice Match</SelectItem></SelectContent></Select></div>
            <div><label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Opponent</label><Input value={newEvent.opponent} onChange={(e) => setNewEvent({ ...newEvent, opponent: e.target.value })} placeholder="Opposing team name" sx={{ mt: 0.5 }} /></div>
            <div><label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Venue</label><Input value={newEvent.venue} onChange={(e) => setNewEvent({ ...newEvent, venue: e.target.value })} placeholder="Match location" sx={{ mt: 0.5 }} /></div>
            <div><label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Date &amp; Time</label><Input type="datetime-local" value={newEvent.date} onChange={(e) => setNewEvent({ ...newEvent, date: e.target.value })} sx={{ mt: 0.5 }} /></div>
          </Box>
          <DialogFooter><Button variant="outline" onClick={() => setIsEventDialogOpen(false)}>Cancel</Button><Button onClick={handleCreate} disabled={createEventMutation.isPending || !newEvent.teamId || !newEvent.date}>{createEventMutation.isPending ? "Scheduling..." : "Schedule Event"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
