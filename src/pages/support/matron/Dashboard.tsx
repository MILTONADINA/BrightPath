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
import Box from "@mui/material/Box";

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
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div><Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Matron Dashboard</Box><Box component="p" sx={{ color: 'text.secondary' }}>Dormitory management, student welfare, and boarding operations</Box></div>
        <Box sx={{ display: 'flex', gap: 1 }}><Button variant="outline"><AssignmentIcon sx={{ mr: 1, height: 16, width: 16 }} />Roll Call</Button><Button onClick={() => setIsIncidentDialogOpen(true)}><AddIcon sx={{ mr: 1, height: 16, width: 16 }} />Report Issue</Button></Box>
      </Box>

      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>{statCards.map((stat) => (<Card key={stat.label}><CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle><stat.icon className={`h-4 w-4 ${stat.color}`} /></CardHeader><CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{isLoading ? "..." : stat.value}</Box></CardContent></Card>))}</Box>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList><TabsTrigger value="dormitories">Dormitories</TabsTrigger><TabsTrigger value="welfare">Welfare</TabsTrigger><TabsTrigger value="students">Students</TabsTrigger><TabsTrigger value="schedule">Schedule</TabsTrigger></TabsList>

        <TabsContent value="dormitories" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Bed sx={{ height: 20, width: 20 }} />Dormitory Overview</CardTitle><CardDescription>Occupancy and house status</CardDescription></CardHeader>
            <CardContent>{dormitoriesLoading ? <p>Loading dormitories...</p> : dormitories && dormitories.length > 0 ? (<Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>{dormitories.map((dorm) => { const occupancy = dorm.boarding_allocations?.filter(a => a.status === "active").length || 0; const occupancyPercent = dorm.capacity ? Math.round((occupancy / dorm.capacity) * 100) : 0; return (<Box key={dorm.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}><Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}><div><Box component="h4" sx={{ fontWeight: 500 }}>{dorm.name}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textTransform: 'capitalize' }}>{dorm.gender} Dormitory</Box></div><Badge variant={occupancyPercent >= 90 ? "destructive" : occupancyPercent >= 70 ? "secondary" : "default"}>{occupancyPercent}% Full</Badge></Box><Box sx={{ fontSize: '0.875rem' }}><Box component="span" sx={{ fontWeight: 500 }}>{occupancy}</Box> / {dorm.capacity} beds occupied</Box><Box sx={{ height: '8px', bgcolor: 'action.hover', borderRadius: '9999px', mt: 1, overflow: 'hidden' }}><div className={`h-full ${occupancyPercent >= 90 ? "bg-red-500" : occupancyPercent >= 70 ? "bg-yellow-500" : "bg-green-500"}`} style={{ width: `${occupancyPercent}%` }} /></Box></Box>); })}</Box>) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><HomeIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>No dormitories configured</p></Box>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="welfare">
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><FavoriteIcon sx={{ height: 20, width: 20 }} />Student Welfare Records</CardTitle><CardDescription>Track and manage student welfare issues</CardDescription></CardHeader>
            <CardContent>{welfareRecords && welfareRecords.length > 0 ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>{welfareRecords.map((record: WelfareRecord) => (<Box key={record.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}><div><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Box component="p" sx={{ fontWeight: 500 }}>{record.students?.first_name} {record.students?.last_name}</Box><Badge className={getPriorityColor(record.priority)}>{record.priority}</Badge></Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{record.type} • {format(new Date(record.created_at), "PP")}</Box><Box component="p" sx={{ fontSize: '0.875rem', mt: 0.5 }}>{record.description?.substring(0, 100)}...</Box></div><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>{record.status === "open" ? (<Button size="sm" onClick={() => updateStatusMutation.mutate({ recordId: record.id, status: "resolved" })}><CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />Resolve</Button>) : (<Badge variant="secondary">Resolved</Badge>)}</Box></Box>))}</Box>) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><FavoriteIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, color: 'success.main' }} /><p>No welfare issues recorded</p></Box>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="students">
          <Card><CardHeader><Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><div><CardTitle>Boarding Students</CardTitle><CardDescription>Search and manage boarding student records</CardDescription></div><Box sx={{ position: 'relative' }}><SearchIcon className="top-2.5" sx={{ position: 'absolute', left: 8, height: 16, width: 16, color: 'text.secondary' }} /><Input placeholder="Search students..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} sx={{ pl: 4, width: 256 }} /></Box></Box></CardHeader>
            <CardContent>{students && students.length > 0 ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>{students.map((student: BoardingStudent) => (<Box key={student.id} className="hover:bg-muted/50" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}><div><Box component="p" sx={{ fontWeight: 500 }}>{student.first_name} {student.last_name}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{student.admission_number} • {student.boarding_allocations?.[0]?.boarding_houses?.name || "Not assigned"}</Box></div><Button variant="outline" size="sm">View Profile</Button></Box>))}</Box>) : searchTerm ? (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><SearchIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>No students found matching "{searchTerm}"</p></Box>) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>Enter a name or admission number to search</p></Box>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="schedule">
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><CalendarTodayIcon sx={{ height: 20, width: 20 }} />Daily Schedule</CardTitle><CardDescription>Boarding routine and activities</CardDescription></CardHeader>
            <CardContent><Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>{[{ time: "06:00", activity: "Wake Up Call", icon: "🌅" }, { time: "06:30", activity: "Morning Prep & Hygiene", icon: "🚿" }, { time: "07:00", activity: "Breakfast", icon: "🍳" }, { time: "07:45", activity: "Classes Begin", icon: "📚" }, { time: "13:00", activity: "Lunch Break", icon: "🍽️" }, { time: "16:30", activity: "End of Classes", icon: "🎒" }, { time: "17:00", activity: "Sports & Recreation", icon: "⚽" }, { time: "19:00", activity: "Dinner", icon: "🍛" }, { time: "20:00", activity: "Prep Time", icon: "📖" }, { time: "22:00", activity: "Lights Out", icon: "💤" }].map((item) => (<Box key={item.activity} sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}><Box component="span" sx={{ fontSize: '1.5rem' }}>{item.icon}</Box><div><Box component="p" sx={{ fontWeight: 500 }}>{item.activity}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{item.time}</Box></div></Box>))}</Box></CardContent>

          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isIncidentDialogOpen} onOpenChange={setIsIncidentDialogOpen}>
        <DialogContent><DialogHeader><DialogTitle>Report Welfare Issue</DialogTitle><DialogDescription>Record a student welfare concern</DialogDescription></DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div><label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Student ID</label><Input value={newIncident.studentId} onChange={(e) => setNewIncident({ ...newIncident, studentId: e.target.value })} placeholder="Enter student ID" sx={{ mt: 0.5 }} /></div>
            <div><label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Issue Type</label><Select value={newIncident.type} onValueChange={(value) => setNewIncident({ ...newIncident, type: value })}><SelectTrigger sx={{ mt: 0.5 }}><SelectValue placeholder="Select type" /></SelectTrigger><SelectContent><SelectItem value="health">Health Concern</SelectItem><SelectItem value="behavioral">Behavioral Issue</SelectItem><SelectItem value="emotional">Emotional Support</SelectItem><SelectItem value="academic">Academic Stress</SelectItem><SelectItem value="social">Social Issue</SelectItem><SelectItem value="other">Other</SelectItem></SelectContent></Select></div>
            <div><label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Priority</label><Select value={newIncident.priority} onValueChange={(value) => setNewIncident({ ...newIncident, priority: value })}><SelectTrigger sx={{ mt: 0.5 }}><SelectValue placeholder="Select priority" /></SelectTrigger><SelectContent><SelectItem value="low">Low</SelectItem><SelectItem value="medium">Medium</SelectItem><SelectItem value="high">High</SelectItem></SelectContent></Select></div>
            <div><label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Description</label><Textarea value={newIncident.description} onChange={(e) => setNewIncident({ ...newIncident, description: e.target.value })} placeholder="Describe the issue..." sx={{ mt: 0.5 }} /></div>
          </Box>
          <DialogFooter><Button variant="outline" onClick={() => setIsIncidentDialogOpen(false)}>Cancel</Button><Button onClick={handleCreate} disabled={createWelfareMutation.isPending || !newIncident.type || !newIncident.description}>{createWelfareMutation.isPending ? "Saving..." : "Submit Report"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
