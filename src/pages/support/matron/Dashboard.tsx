import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import AssignmentIcon from "@mui/icons-material/Assignment";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import FavoriteIcon from "@mui/icons-material/Favorite";
import HomeIcon from "@mui/icons-material/Home";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import WarningIcon from "@mui/icons-material/Warning";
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
import { useMatronStats, useMatronDormitories, useWelfareRecords, useBoardingStudents, useUpdateWelfareStatus, useCreateWelfareRecord, WelfareRecord, BoardingStudent, CreateWelfareInput } from "@/hooks/useMatron";
import { useTranslation } from "react-i18next";

export default function MatronDashboard() {
  const { t } = useTranslation('pages');
  const [activeTab, setActiveTab] = useState("dormitories");
  const [searchTerm, setSearchTerm] = useState("");
  const [isIncidentDialogOpen, setIsIncidentDialogOpen] = useState(false);
  const [newIncident, setNewIncident] = useState<CreateWelfareInput>({ studentId: "", type: "", description: "", priority: "low" });

  const { data: stats, isLoading, error: statsError } = useMatronStats();
  const { data: dormitories, isLoading: dormitoriesLoading, error: dormitoriesError } = useMatronDormitories();
  const { data: welfareRecords, error: welfareRecordsError } = useWelfareRecords();
  const { data: students, error: studentsError } = useBoardingStudents(searchTerm);

  const updateStatusMutation = useUpdateWelfareStatus();
  const createWelfareMutation = useCreateWelfareRecord();

  const handleCreate = () => { createWelfareMutation.mutate(newIncident, { onSuccess: () => { setIsIncidentDialogOpen(false); setNewIncident({ studentId: "", type: "", description: "", priority: "low" }); } }); };
  const getPriorityColor = (priority: string) => { switch (priority) { case "high": return "bg-red-100 text-red-800"; case "medium": return "bg-yellow-100 text-yellow-800"; default: return "bg-green-100 text-green-800"; } };

  const statCards = [
    { label: "Dormitories", value: stats?.dormitories || 0, icon: HomeIcon, color: "text-blue-600" },
    { label: "Boarding Students", value: stats?.students || 0, icon: PeopleIcon, color: "text-green-600" },
    { label: "Welfare Issues", value: stats?.welfareIssues || 0, icon: FavoriteIcon, color: "text-orange-600" },
    { label: "Weekly Incidents", value: stats?.incidents || 0, icon: WarningIcon, color: "text-red-600" },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-start">
        <div><h1 className="text-3xl font-bold tracking-tight">Matron Dashboard</h1><p className="text-muted-foreground">Dormitory management, student welfare, and boarding operations</p></div>
        <div className="flex gap-2"><Button variant="outline"><AssignmentIcon className="mr-2 h-4 w-4" />Roll Call</Button><Button onClick={() => setIsIncidentDialogOpen(true)}><AddIcon className="mr-2 h-4 w-4" />Report Issue</Button></div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">{statCards.map((stat) => (<Card key={stat.label}><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">{stat.label}</CardTitle><stat.icon className={`h-4 w-4 ${stat.color}`} /></CardHeader><CardContent><div className="text-2xl font-bold">{isLoading ? "..." : stat.value}</div></CardContent></Card>))}</div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList><TabsTrigger value="dormitories">Dormitories</TabsTrigger><TabsTrigger value="welfare">Welfare</TabsTrigger><TabsTrigger value="students">Students</TabsTrigger><TabsTrigger value="schedule">Schedule</TabsTrigger></TabsList>

        <TabsContent value="dormitories" className="space-y-4">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><Bed className="h-5 w-5" />Dormitory Overview</CardTitle><CardDescription>Occupancy and house status</CardDescription></CardHeader>
            <CardContent>{dormitoriesLoading ? <p>Loading dormitories...</p> : dormitories && dormitories.length > 0 ? (<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{dormitories.map((dorm) => { const occupancy = dorm.boarding_allocations?.filter(a => a.status === "active").length || 0; const occupancyPercent = dorm.capacity ? Math.round((occupancy / dorm.capacity) * 100) : 0; return (<div key={dorm.id} className="border rounded-lg p-4"><div className="flex justify-between items-start mb-2"><div><h4 className="font-medium">{dorm.name}</h4><p className="text-sm text-muted-foreground capitalize">{dorm.gender} Dormitory</p></div><Badge variant={occupancyPercent >= 90 ? "destructive" : occupancyPercent >= 70 ? "secondary" : "default"}>{occupancyPercent}% Full</Badge></div><div className="text-sm"><span className="font-medium">{occupancy}</span> / {dorm.capacity} beds occupied</div><div className="h-2 bg-muted rounded-full mt-2 overflow-hidden"><div className={`h-full ${occupancyPercent >= 90 ? "bg-red-500" : occupancyPercent >= 70 ? "bg-yellow-500" : "bg-green-500"}`} style={{ width: `${occupancyPercent}%` }} /></div></div>); })}</div>) : (<div className="text-center py-8 text-muted-foreground"><HomeIcon className="h-12 w-12 mx-auto mb-2 opacity-50" /><p>No dormitories configured</p></div>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="welfare">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><FavoriteIcon className="h-5 w-5" />Student Welfare Records</CardTitle><CardDescription>Track and manage student welfare issues</CardDescription></CardHeader>
            <CardContent>{welfareRecords && welfareRecords.length > 0 ? (<div className="space-y-3">{welfareRecords.map((record: WelfareRecord) => (<div key={record.id} className="flex items-center justify-between p-4 border rounded-lg"><div><div className="flex items-center gap-2"><p className="font-medium">{record.students?.first_name} {record.students?.last_name}</p><Badge className={getPriorityColor(record.priority)}>{record.priority}</Badge></div><p className="text-sm text-muted-foreground">{record.type} • {format(new Date(record.created_at), "PP")}</p><p className="text-sm mt-1">{record.description?.substring(0, 100)}...</p></div><div className="flex items-center gap-2">{record.status === "open" ? (<Button size="sm" onClick={() => updateStatusMutation.mutate({ recordId: record.id, status: "resolved" })}><CheckCircleIcon className="h-4 w-4 mr-1" />Resolve</Button>) : (<Badge variant="secondary">Resolved</Badge>)}</div></div>))}</div>) : (<div className="text-center py-8 text-muted-foreground"><FavoriteIcon className="h-12 w-12 mx-auto mb-2 text-green-500" /><p>No welfare issues recorded</p></div>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="students">
          <Card><CardHeader><div className="flex justify-between items-center"><div><CardTitle>Boarding Students</CardTitle><CardDescription>Search and manage boarding student records</CardDescription></div><div className="relative"><SearchIcon className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" /><Input placeholder="Search students..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-8 w-64" /></div></div></CardHeader>
            <CardContent>{students && students.length > 0 ? (<div className="space-y-2">{students.map((student: BoardingStudent) => (<div key={student.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50"><div><p className="font-medium">{student.first_name} {student.last_name}</p><p className="text-sm text-muted-foreground">{student.admission_number} • {student.boarding_allocations?.[0]?.boarding_houses?.name || "Not assigned"}</p></div><Button variant="outline" size="sm">View Profile</Button></div>))}</div>) : searchTerm ? (<div className="text-center py-8 text-muted-foreground"><SearchIcon className="h-12 w-12 mx-auto mb-2 opacity-50" /><p>No students found matching "{searchTerm}"</p></div>) : (<div className="text-center py-8 text-muted-foreground"><PeopleIcon className="h-12 w-12 mx-auto mb-2 opacity-50" /><p>Enter a name or admission number to search</p></div>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="schedule">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><CalendarTodayIcon className="h-5 w-5" />Daily Schedule</CardTitle><CardDescription>Boarding routine and activities</CardDescription></CardHeader>
            <CardContent><div className="space-y-4">{[{ time: "06:00", activity: "Wake Up Call", icon: "🌅" }, { time: "06:30", activity: "Morning Prep & Hygiene", icon: "🚿" }, { time: "07:00", activity: "Breakfast", icon: "🍳" }, { time: "07:45", activity: "Classes Begin", icon: "📚" }, { time: "13:00", activity: "Lunch Break", icon: "🍽️" }, { time: "16:30", activity: "End of Classes", icon: "🎒" }, { time: "17:00", activity: "Sports & Recreation", icon: "⚽" }, { time: "19:00", activity: "Dinner", icon: "🍛" }, { time: "20:00", activity: "Prep Time", icon: "📖" }, { time: "22:00", activity: "Lights Out", icon: "💤" }].map((item) => (<div key={item.activity} className="flex items-center gap-4 p-3 border rounded-lg"><span className="text-2xl">{item.icon}</span><div><p className="font-medium">{item.activity}</p><p className="text-sm text-muted-foreground">{item.time}</p></div></div>))}</div></CardContent>

          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isIncidentDialogOpen} onOpenChange={setIsIncidentDialogOpen}>
        <DialogContent><DialogHeader><DialogTitle>Report Welfare Issue</DialogTitle><DialogDescription>Record a student welfare concern</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div><label className="text-sm font-medium">Student ID</label><Input value={newIncident.studentId} onChange={(e) => setNewIncident({ ...newIncident, studentId: e.target.value })} placeholder="Enter student ID" className="mt-1" /></div>
            <div><label className="text-sm font-medium">Issue Type</label><Select value={newIncident.type} onValueChange={(value) => setNewIncident({ ...newIncident, type: value })}><SelectTrigger className="mt-1"><SelectValue placeholder="Select type" /></SelectTrigger><SelectContent><SelectItem value="health">Health Concern</SelectItem><SelectItem value="behavioral">Behavioral Issue</SelectItem><SelectItem value="emotional">Emotional Support</SelectItem><SelectItem value="academic">Academic Stress</SelectItem><SelectItem value="social">Social Issue</SelectItem><SelectItem value="other">Other</SelectItem></SelectContent></Select></div>
            <div><label className="text-sm font-medium">Priority</label><Select value={newIncident.priority} onValueChange={(value) => setNewIncident({ ...newIncident, priority: value })}><SelectTrigger className="mt-1"><SelectValue placeholder="Select priority" /></SelectTrigger><SelectContent><SelectItem value="low">Low</SelectItem><SelectItem value="medium">Medium</SelectItem><SelectItem value="high">High</SelectItem></SelectContent></Select></div>
            <div><label className="text-sm font-medium">Description</label><Textarea value={newIncident.description} onChange={(e) => setNewIncident({ ...newIncident, description: e.target.value })} placeholder="Describe the issue..." className="mt-1" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsIncidentDialogOpen(false)}>Cancel</Button><Button onClick={handleCreate} disabled={createWelfareMutation.isPending || !newIncident.type || !newIncident.description}>{createWelfareMutation.isPending ? "Saving..." : "Submit Report"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
