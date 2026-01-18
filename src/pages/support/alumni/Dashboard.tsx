import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import BusinessIcon from "@mui/icons-material/Business";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import FavoriteIcon from "@mui/icons-material/Favorite";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";
import PhoneIcon from "@mui/icons-material/Phone";
import PlaceIcon from "@mui/icons-material/Place";
import SchoolIcon from "@mui/icons-material/School";
import SearchIcon from "@mui/icons-material/Search";
import WorkIcon from "@mui/icons-material/Work";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { useAlumniStats, useAlumniDirectory, useAlumniEvents, useAlumniDonations, useCreateAlumniEvent } from "@/hooks/useAlumni";
import type { Alumni, AlumniEvent, AlumniDonation } from "@/lib/api/alumni";
import { useTranslation } from "react-i18next";

export default function AlumniDashboard() {
  const { t } = useTranslation('pages');
  const [activeTab, setActiveTab] = useState("directory");
  const [searchTerm, setSearchTerm] = useState("");
  const [isEventDialogOpen, setIsEventDialogOpen] = useState(false);
  const [newEvent, setNewEvent] = useState({ title: "", date: "", location: "", description: "", type: "reunion" });

  const { data: stats, isLoading, error: statsError } = useAlumniStats();
  const { data: alumni, isLoading: alumniLoading, error: alumniError } = useAlumniDirectory(searchTerm);
  const { data: events, error: eventsError } = useAlumniEvents();
  const { data: donations, error: donationsError } = useAlumniDonations();
  const createEventMutation = useCreateAlumniEvent();

  const handleCreate = () => { createEventMutation.mutate(newEvent, { onSuccess: () => { setIsEventDialogOpen(false); setNewEvent({ title: "", date: "", location: "", description: "", type: "reunion" }); } }); };
  const formatCurrency = (amount: number) => new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" }).format(amount);

  const statCards = [
    { label: "Registered Alumni", value: stats?.totalAlumni || 0, icon: SchoolIcon, color: "text-blue-600" },
    { label: "Graduation Classes", value: stats?.graduationClasses || 0, icon: CalendarTodayIcon, color: "text-green-600" },
    { label: "Upcoming Events", value: stats?.upcomingEvents || 0, icon: PeopleIcon, color: "text-purple-600" },
    { label: "Total Donations", value: formatCurrency(stats?.totalDonations || 0), icon: FavoriteIcon, color: "text-red-600" },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-start">
        <div><h1 className="text-3xl font-bold">Alumni Dashboard</h1><p className="text-muted-foreground">Alumni relations and engagement</p></div>
        <div className="flex gap-2"><Button variant="outline"><MailIcon className="mr-2 h-4 w-4" />Newsletter</Button><Button onClick={() => setIsEventDialogOpen(true)}><AddIcon className="mr-2 h-4 w-4" />Create Event</Button></div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">{statCards.map((stat) => (<Card key={stat.label}><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-sm font-medium">{stat.label}</CardTitle><stat.icon className={`h-4 w-4 ${stat.color}`} /></CardHeader><CardContent><div className="text-2xl font-bold">{isLoading ? "..." : typeof stat.value === "number" ? stat.value : stat.value}</div></CardContent></Card>))}</div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList><TabsTrigger value="directory">Directory</TabsTrigger><TabsTrigger value="events">Events</TabsTrigger><TabsTrigger value="donations">Donations</TabsTrigger><TabsTrigger value="outreach">Outreach</TabsTrigger></TabsList>

        <TabsContent value="directory">
          <Card><CardHeader><div className="flex justify-between"><div><CardTitle><SchoolIcon className="inline h-5 w-5 mr-2" />Alumni Directory</CardTitle></div><div className="relative"><SearchIcon className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" /><Input placeholder="Search..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-8 w-72" /></div></div></CardHeader>
            <CardContent>{alumniLoading ? <p>Loading...</p> : alumni?.length ? (<div className="space-y-3">{alumni.map((alum: Alumni) => (<div key={alum.id} className="flex justify-between p-4 border rounded-lg"><div><h4 className="font-medium">Alumni #{alum.id.slice(0,8)}</h4><Badge variant="outline">Class of {alum.graduation_year}</Badge>{alum.current_occupation && <p className="text-sm text-muted-foreground"><WorkIcon className="inline h-3 w-3 mr-1" />{alum.current_occupation} at {alum.current_company}</p>}</div><Button size="sm" variant="outline">View</Button></div>))}</div>) : <div className="text-center py-8 text-muted-foreground"><SchoolIcon className="h-12 w-12 mx-auto mb-2 opacity-50" /><p>No alumni found</p></div>}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="events">
          <Card><CardHeader><CardTitle><CalendarTodayIcon className="inline h-5 w-5 mr-2" />Upcoming Events</CardTitle></CardHeader>
            <CardContent>{events?.length ? (<div className="space-y-3">{events.map((event: AlumniEvent) => (<div key={event.id} className="flex justify-between p-4 border rounded-lg"><div><h4 className="font-medium">{event.title}</h4><p className="text-sm text-muted-foreground">{format(new Date(event.event_date), "PPP")}</p>{event.location && <p className="text-sm text-muted-foreground"><PlaceIcon className="inline h-3 w-3" /> {event.location}</p>}</div><Badge variant="secondary">{event.event_type}</Badge></div>))}</div>) : <div className="text-center py-8"><CalendarTodayIcon className="h-12 w-12 mx-auto mb-2 opacity-50" /><p>No events</p><Button className="mt-2" onClick={() => setIsEventDialogOpen(true)}>Create Event</Button></div>}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="donations">
          <Card><CardHeader><CardTitle><FavoriteIcon className="inline h-5 w-5 mr-2 text-red-500" />Recent Donations</CardTitle></CardHeader>
            <CardContent>{donations?.length ? (<div className="space-y-3">{donations.map((d: AlumniDonation) => (<div key={d.id} className="flex justify-between p-4 border rounded-lg"><div><p className="font-medium">{d.purpose || "General Fund"}</p></div><p className="font-bold text-green-600">{formatCurrency(d.amount)}</p></div>))}</div>) : <div className="text-center py-8"><FavoriteIcon className="h-12 w-12 mx-auto mb-2 opacity-50" /><p>No donations yet</p></div>}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="outreach">
          <Card><CardHeader><CardTitle>Outreach</CardTitle></CardHeader>
            <CardContent><div className="grid gap-4 md:grid-cols-3"><Button variant="outline" className="h-20 flex-col"><MailIcon className="h-6 w-6 mb-2" />Email Campaign</Button><Button variant="outline" className="h-20 flex-col"><BusinessIcon className="h-6 w-6 mb-2" />Career Network</Button><Button variant="outline" className="h-20 flex-col"><PeopleIcon className="h-6 w-6 mb-2" />Mentorship</Button></div></CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isEventDialogOpen} onOpenChange={setIsEventDialogOpen}>
        <DialogContent><DialogHeader><DialogTitle>Create Alumni Event</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Input placeholder="Event title" value={newEvent.title} onChange={(e) => setNewEvent({...newEvent, title: e.target.value})} />
            <Select value={newEvent.type} onValueChange={(v) => setNewEvent({...newEvent, type: v})}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="reunion">Reunion</SelectItem><SelectItem value="fundraising">Fundraiser</SelectItem><SelectItem value="networking">Networking</SelectItem></SelectContent></Select>
            <Input type="date" value={newEvent.date} onChange={(e) => setNewEvent({...newEvent, date: e.target.value})} />
            <Input placeholder="Location" value={newEvent.location} onChange={(e) => setNewEvent({...newEvent, location: e.target.value})} />
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsEventDialogOpen(false)}>Cancel</Button><Button onClick={handleCreate} disabled={createEventMutation.isPending || !newEvent.title}>{createEventMutation.isPending ? "Creating..." : "Create"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
