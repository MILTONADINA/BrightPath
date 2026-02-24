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
import { Medal } from "lucide-react";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { useSportsStats, useSportsTeams, useSportsEvents, useCreateSportsEvent, SportsTeam, SportsEvent, CreateEventInput } from "@/hooks/useSports";
import { useTranslation } from "react-i18next";

export default function SportsCoachDashboard() {
  const { t } = useTranslation('pages');
  const [activeTab, setActiveTab] = useState("teams");
  const [isEventDialogOpen, setIsEventDialogOpen] = useState(false);
  const [newEvent, setNewEvent] = useState<CreateEventInput>({ teamId: "", eventType: "match", opponent: "", venue: "", date: "", notes: "" });

  const { data: stats, isLoading, error: statsError } = useSportsStats();
  const { data: teams, isLoading: teamsLoading, error: teamsError } = useSportsTeams();
  const { data: events, error: eventsError } = useSportsEvents(true);
  const { data: results, error: resultsError } = useSportsEvents(false, 10);

  const createEventMutation = useCreateSportsEvent();

  const handleCreate = () => { createEventMutation.mutate(newEvent, { onSuccess: () => { setIsEventDialogOpen(false); setNewEvent({ teamId: "", eventType: "match", opponent: "", venue: "", date: "", notes: "" }); } }); };

  const getResultBadge = (result: string) => { switch (result) { case "win": return <Badge className="bg-green-100 text-green-800">Won</Badge>; case "loss": return <Badge className="bg-red-100 text-red-800">Lost</Badge>; case "draw": return <Badge className="bg-yellow-100 text-yellow-800">Draw</Badge>; default: return <Badge variant="secondary">{result}</Badge>; } };

  const statCards = [
    { label: "Active Teams", value: stats?.teams || 0, icon: PeopleIcon, color: "text-blue-600" },
    { label: "Athletes", value: stats?.athletes || 0, icon: TimelineIcon, color: "text-green-600" },
    { label: "Upcoming Events", value: stats?.upcomingEvents || 0, icon: CalendarTodayIcon, color: "text-purple-600" },
    { label: "Season Wins", value: stats?.recentWins || 0, icon: EmojiEventsIcon, color: "text-yellow-600" },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-start">
        <div><h1 className="text-3xl font-bold tracking-tight">Sports Coach Dashboard</h1><p className="text-muted-foreground">Teams, fixtures, training schedules, and performance tracking</p></div>
        <div className="flex gap-2"><Button variant="outline"><AssignmentIcon className="mr-2 h-4 w-4" />Training Plan</Button><Button onClick={() => setIsEventDialogOpen(true)}><AddIcon className="mr-2 h-4 w-4" />Schedule Event</Button></div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">{statCards.map((stat) => (<Card key={stat.label}><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">{stat.label}</CardTitle><stat.icon className={`h-4 w-4 ${stat.color}`} /></CardHeader><CardContent><div className="text-2xl font-bold">{isLoading ? "..." : stat.value.toLocaleString()}</div></CardContent></Card>))}</div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList><TabsTrigger value="teams">Teams</TabsTrigger><TabsTrigger value="fixtures">Fixtures</TabsTrigger><TabsTrigger value="results">Results</TabsTrigger><TabsTrigger value="training">Training</TabsTrigger></TabsList>

        <TabsContent value="teams" className="space-y-4">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><PeopleIcon className="h-5 w-5" />Sports Teams</CardTitle><CardDescription>Manage school teams and rosters</CardDescription></CardHeader>
            <CardContent>{teamsLoading ? (<p>Loading teams...</p>) : teams && teams.length > 0 ? (<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{teams.map((team: SportsTeam) => { const activeMembers = team.sports_team_members?.filter((m) => m.status === "active").length || 0; return (<div key={team.id} className="border rounded-lg p-4"><div className="flex justify-between items-start mb-2"><div><h4 className="font-medium">{team.name}</h4><p className="text-sm text-muted-foreground capitalize">{team.sport} • {team.category}</p></div><Badge variant="outline">{activeMembers} athletes</Badge></div><div className="flex gap-2 mt-3"><Button size="sm" variant="outline" className="flex-1">Roster</Button><Button size="sm" variant="outline" className="flex-1">Schedule</Button></div></div>); })}</div>) : (<div className="text-center py-8 text-muted-foreground"><PeopleIcon className="h-12 w-12 mx-auto mb-2 opacity-50" /><p>No teams configured</p><Button className="mt-2">Create Team</Button></div>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fixtures">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><CalendarTodayIcon className="h-5 w-5" />Upcoming Fixtures</CardTitle><CardDescription>Scheduled matches and competitions</CardDescription></CardHeader>
            <CardContent>{events && events.length > 0 ? (<div className="space-y-3">{events.map((event: SportsEvent) => (<div key={event.id} className="flex items-center justify-between p-4 border rounded-lg"><div><div className="flex items-center gap-2"><h4 className="font-medium">{event.sports_teams?.name}</h4><span className="text-muted-foreground">vs</span><span className="font-medium">{event.opponent || "TBD"}</span></div><p className="text-sm text-muted-foreground">{event.sports_teams?.sport} • {event.event_type}</p><p className="text-sm text-muted-foreground flex items-center gap-1"><PlaceIcon className="h-3 w-3" />{event.venue || "Venue TBD"}</p></div><div className="text-right"><p className="font-medium">{format(new Date(event.event_date), "EEE, MMM d")}</p><p className="text-sm text-muted-foreground">{format(new Date(event.event_date), "h:mm a")}</p></div></div>))}</div>) : (<div className="text-center py-8 text-muted-foreground"><CalendarTodayIcon className="h-12 w-12 mx-auto mb-2 opacity-50" /><p>No upcoming fixtures</p><Button className="mt-2" onClick={() => setIsEventDialogOpen(true)}>Schedule Match</Button></div>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="results">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><EmojiEventsIcon className="h-5 w-5" />Recent Results</CardTitle><CardDescription>Match outcomes and scores</CardDescription></CardHeader>
            <CardContent>{results && results.length > 0 ? (<div className="space-y-3">{results.map((result: SportsEvent) => (<div key={result.id} className="flex items-center justify-between p-4 border rounded-lg"><div><div className="flex items-center gap-2"><h4 className="font-medium">{result.sports_teams?.name}</h4><span className="text-muted-foreground">vs</span><span>{result.opponent}</span></div><p className="text-sm text-muted-foreground">{format(new Date(result.event_date), "PP")} • {result.event_type}</p></div><div className="flex items-center gap-3">{result.score_for !== null && result.score_against !== null && (<span className="text-lg font-bold">{result.score_for} - {result.score_against}</span>)}{result.result && getResultBadge(result.result)}</div></div>))}</div>) : (<div className="text-center py-8 text-muted-foreground"><EmojiEventsIcon className="h-12 w-12 mx-auto mb-2 opacity-50" /><p>No results recorded yet</p></div>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="training">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><GpsFixedIcon className="h-5 w-5" />Training Management</CardTitle><CardDescription>Practice schedules and drills</CardDescription></CardHeader>
            <CardContent><div className="grid gap-4 md:grid-cols-3"><Button variant="outline" className="h-20 flex-col"><TimerIcon className="h-6 w-6 mb-2" />Training Schedule</Button><Button variant="outline" className="h-20 flex-col"><TimelineIcon className="h-6 w-6 mb-2" />Fitness Tests</Button><Button variant="outline" className="h-20 flex-col"><Medal className="h-6 w-6 mb-2" />Player Stats</Button></div><div className="mt-6"><h4 className="font-medium mb-3">This Week's Training</h4><div className="space-y-2">{[{ day: "Monday", time: "3:30 PM", focus: "Endurance Training" }, { day: "Wednesday", time: "3:30 PM", focus: "Technical Drills" }, { day: "Friday", time: "3:30 PM", focus: "Match Simulation" }].map((session) => (<div key={session.day} className="flex items-center justify-between p-3 border rounded-lg"><div><p className="font-medium">{session.day}</p><p className="text-sm text-muted-foreground">{session.focus}</p></div><Badge variant="secondary">{session.time}</Badge></div>))}</div></div></CardContent>

          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isEventDialogOpen} onOpenChange={setIsEventDialogOpen}>
        <DialogContent><DialogHeader><DialogTitle>Schedule Sports Event</DialogTitle><DialogDescription>Add a match, competition, or tournament</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div><label className="text-sm font-medium">Team</label><Select value={newEvent.teamId} onValueChange={(value) => setNewEvent({ ...newEvent, teamId: value })}><SelectTrigger className="mt-1"><SelectValue placeholder="Select team" /></SelectTrigger><SelectContent>{teams?.map((team: SportsTeam) => (<SelectItem key={team.id} value={team.id}>{team.name} ({team.sport})</SelectItem>))}</SelectContent></Select></div>
            <div><label className="text-sm font-medium">Event Type</label><Select value={newEvent.eventType} onValueChange={(value) => setNewEvent({ ...newEvent, eventType: value })}><SelectTrigger className="mt-1"><SelectValue placeholder="Select type" /></SelectTrigger><SelectContent><SelectItem value="match">Regular Match</SelectItem><SelectItem value="friendly">Friendly</SelectItem><SelectItem value="tournament">Tournament</SelectItem><SelectItem value="championship">Championship</SelectItem><SelectItem value="practice">Practice Match</SelectItem></SelectContent></Select></div>
            <div><label className="text-sm font-medium">Opponent</label><Input value={newEvent.opponent} onChange={(e) => setNewEvent({ ...newEvent, opponent: e.target.value })} placeholder="Opposing team name" className="mt-1" /></div>
            <div><label className="text-sm font-medium">Venue</label><Input value={newEvent.venue} onChange={(e) => setNewEvent({ ...newEvent, venue: e.target.value })} placeholder="Match location" className="mt-1" /></div>
            <div><label className="text-sm font-medium">Date & Time</label><Input type="datetime-local" value={newEvent.date} onChange={(e) => setNewEvent({ ...newEvent, date: e.target.value })} className="mt-1" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsEventDialogOpen(false)}>Cancel</Button><Button onClick={handleCreate} disabled={createEventMutation.isPending || !newEvent.teamId || !newEvent.date}>{createEventMutation.isPending ? "Scheduling..." : "Schedule Event"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
