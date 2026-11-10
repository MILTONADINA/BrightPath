import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import BedIcon from "@mui/icons-material/Bed";
import AssignmentIcon from "@mui/icons-material/Assignment";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import FavoriteIcon from "@mui/icons-material/Favorite";
import HomeIcon from "@mui/icons-material/Home";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import WarningIcon from "@mui/icons-material/Warning";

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

import Box from "@mui/material/Box";
import { ErrorState } from "@/components/shared/ErrorState";
import {  } from "@mui/material";

export default function MatronDashboard() {

  const [activeTab, setActiveTab] = useState("dormitories");
  const [searchTerm, setSearchTerm] = useState("");
  const [isIncidentDialogOpen, setIsIncidentDialogOpen] = useState(false);
  // Dialog-local student search + selected name. studentId always holds a real
  // student UUID (chosen from the picker), never matron-typed free text — the
  // backend CreateExeatRequestDto declares student_id as @IsUUID, so a typed
  // name/admission-number would 400. See form-field-mapping finding.
  const [incidentSearch, setIncidentSearch] = useState("");
  const [selectedStudentName, setSelectedStudentName] = useState("");
  const [newIncident, setNewIncident] = useState<CreateWelfareInput>({ studentId: "", type: "", description: "" });

  const { data: stats, isLoading, error: statsError, refetch: refetchStats } = useMatronStats();
  const { data: dormitories, isLoading: dormitoriesLoading, error: dormitoriesError, refetch: refetchDormitories } = useMatronDormitories();
  const { data: welfareRecords, error: welfareError, refetch: refetchWelfare } = useWelfareRecords();
  const { data: students, error: studentsError, refetch: refetchStudents } = useBoardingStudents(searchTerm);
  const { data: incidentStudents, error: incidentStudentsError, refetch: refetchIncidentStudents } = useBoardingStudents(incidentSearch);

  const updateStatusMutation = useUpdateWelfareStatus();
  const createWelfareMutation = useCreateWelfareRecord();
  // INV-TRUTH-001: rejected boarding/welfare reads are not zero incidents or
  // proof that dormitories, welfare records, or student searches are empty.
  const readError = statsError || dormitoriesError || welfareError || studentsError || incidentStudentsError;
  if (readError) return <ErrorState error={readError} retry={() => void Promise.all([refetchStats(), refetchDormitories(), refetchWelfare(), refetchStudents(), refetchIncidentStudents()])} />;


  const resetIncident = () => { setNewIncident({ studentId: "", type: "", description: "" }); setIncidentSearch(""); setSelectedStudentName(""); };
  const selectIncidentStudent = (student: BoardingStudent) => { setNewIncident((prev) => ({ ...prev, studentId: student.id })); setSelectedStudentName(`${student.first_name} ${student.last_name}`.trim()); };
  const closeIncidentDialog = () => { setIsIncidentDialogOpen(false); resetIncident(); };
  const handleCreate = () => { createWelfareMutation.mutate(newIncident, { onSuccess: () => { setIsIncidentDialogOpen(false); resetIncident(); } }); };
  const getPriorityColor = (priority: string): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" => { switch (priority) { case "high": return "destructive"; case "medium": return "warning"; default: return "success"; } };

  const statCards = [
    { label: "Dormitories", value: stats?.dormitories || 0, icon: HomeIcon, color: "info.main" },
    { label: "Boarding Students", value: stats?.students || 0, icon: PeopleIcon, color: "success.main" },
    { label: "Welfare Issues", value: stats?.welfareIssues || 0, icon: FavoriteIcon, color: "warning.main" },
    { label: "Weekly Incidents", value: stats?.incidents ?? "Not measured", icon: WarningIcon, color: "error.main" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div><Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, letterSpacing: '-0.015em' }}>Matron Dashboard</Box><Box component="p" sx={{ color: 'text.secondary' }}>Dormitory management, student welfare, and boarding operations</Box></div>
        <Box sx={{ display: 'flex', gap: 1 }}><Button variant="outline" onClick={() => setActiveTab("schedule")}><AssignmentIcon sx={{ mr: 1, height: 16, width: 16 }} />Roll Call</Button><Button onClick={() => setIsIncidentDialogOpen(true)}><AddIcon sx={{ mr: 1, height: 16, width: 16 }} />Report Issue</Button></Box>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(4, 1fr)' } }}>{statCards.map((stat) => (<Card key={stat.label}><CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle><stat.icon sx={{ fontSize: 16, color: stat.color }} /></CardHeader><CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{isLoading ? "..." : stat.value}</Box></CardContent></Card>))}</Box>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList><TabsTrigger value="dormitories">Dormitories</TabsTrigger><TabsTrigger value="welfare">Welfare</TabsTrigger><TabsTrigger value="students">Students</TabsTrigger><TabsTrigger value="schedule">Schedule</TabsTrigger></TabsList>

        <TabsContent value="dormitories" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><BedIcon sx={{ height: 20, width: 20 }} />Dormitory Overview</CardTitle><CardDescription>Occupancy and house status</CardDescription></CardHeader>
            <CardContent>{dormitoriesLoading ? <p>Loading dormitories...</p> : dormitories && dormitories.length > 0 ? (<Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>{dormitories.map((dorm) => { const occupancy = dorm._count?.bed_allocations ?? 0; const occupancyPercent = dorm.capacity ? Math.round((occupancy / dorm.capacity) * 100) : 0; return (<Box key={dorm.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}><Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}><div><Box component="h4" sx={{ fontWeight: 500 }}>{dorm.name}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textTransform: 'capitalize' }}>{dorm.gender_restriction} Dormitory</Box></div><Badge variant={occupancyPercent >= 90 ? "destructive" : occupancyPercent >= 70 ? "secondary" : "default"}>{occupancyPercent}% Full</Badge></Box><Box sx={{ fontSize: '0.875rem' }}><Box component="span" sx={{ fontWeight: 500 }}>{occupancy}</Box> / {dorm.capacity} beds occupied</Box><Box sx={{ height: '8px', bgcolor: 'action.hover', borderRadius: '9999px', mt: 1, overflow: 'hidden' }}><Box sx={{ height: '100%', bgcolor: occupancyPercent >= 90 ? 'error.main' : occupancyPercent >= 70 ? 'warning.main' : 'success.main', width: `${occupancyPercent}%` }} /></Box></Box>); })}</Box>) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><HomeIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>No dormitories configured</p></Box>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="welfare">
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><FavoriteIcon sx={{ height: 20, width: 20 }} />Student Welfare Records</CardTitle><CardDescription>Track and manage student welfare issues</CardDescription></CardHeader>
            <CardContent>{welfareRecords && welfareRecords.length > 0 ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>{welfareRecords.map((record: WelfareRecord) => (<Box key={record.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}><div><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Box component="p" sx={{ fontWeight: 500 }}>{record.students?.first_name} {record.students?.last_name}</Box>{record.priority ? <Badge variant={getPriorityColor(record.priority)}>{record.priority}</Badge> : <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>Priority not measured</Box>}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{record.type} • {format(new Date(record.created_at), "PP")}</Box><Box component="p" sx={{ fontSize: '0.875rem', mt: 0.5 }}>{record.description?.substring(0, 100)}...</Box></div><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>{record.status === "open" ? (<Button size="sm" onClick={() => updateStatusMutation.mutate({ recordId: record.id, status: "resolved" })}><CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />Resolve</Button>) : (<Badge variant="secondary">Resolved</Badge>)}</Box></Box>))}</Box>) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><FavoriteIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, color: 'success.main' }} /><p>No welfare issues recorded</p></Box>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="students">
          <Card><CardHeader><Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><div><CardTitle>Boarding Students</CardTitle><CardDescription>Search and manage boarding student records</CardDescription></div><Box sx={{ position: 'relative' }}><SearchIcon sx={{ position: 'absolute', top: 10, left: 8, fontSize: 16, color: 'text.secondary' }} /><Input placeholder="Search students..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} sx={{ pl: 4, width: 256 }} /></Box></Box></CardHeader>
            <CardContent>{students && students.length > 0 ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>{students.map((student: BoardingStudent) => (<Box key={student.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px', '&:hover': { bgcolor: 'action.hover' } }}><div><Box component="p" sx={{ fontWeight: 500 }}>{student.first_name} {student.last_name}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{student.admission_number} • {student.boarding_allocations?.[0]?.boarding_houses?.name || "Not assigned"}</Box></div><Button variant="outline" size="sm" disabled title="Student profile view coming soon" aria-label="View Profile (coming soon)">View Profile</Button></Box>))}</Box>) : searchTerm ? (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><SearchIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>No students found matching "{searchTerm}"</p></Box>) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>Enter a name or admission number to search</p></Box>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="schedule">
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><CalendarTodayIcon sx={{ height: 20, width: 20 }} />Daily Schedule</CardTitle><CardDescription>Boarding routine and activities</CardDescription></CardHeader>
            <CardContent>{/* R121-06 sweep / INV-TRUTH-002: this card used to map a ten-row
                literal boarding routine (06:00 Wake Up Call … 22:00 Lights Out) that was
                byte-identical for every school on the platform and read as this school's
                own timetable. BrightPath stores no boarding-routine records, so the only
                honest thing to render is that nothing is configured. Requires a backend
                boarding-routine model + endpoint before real rows can be shown. */}
              <Box data-testid="daily-routine-unconfigured" sx={{ color: 'text.secondary', py: 4, textAlign: 'center' }}>
                <CalendarTodayIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                <Box component="p">No boarding routine configured for this school.</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', mt: 0.5 }}>Daily routine scheduling is not available yet — BrightPath does not hold a routine for this school.</Box>
              </Box>
            </CardContent>

          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isIncidentDialogOpen} onOpenChange={(open: boolean) => (open ? setIsIncidentDialogOpen(true) : closeIncidentDialog())}>
        <DialogContent><DialogHeader><DialogTitle>Report Welfare Issue</DialogTitle><DialogDescription>Record a student welfare concern</DialogDescription></DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div>
              <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Student</Box>
              {newIncident.studentId ? (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 0.5, p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box component="span" sx={{ fontWeight: 500 }}>{selectedStudentName || "Selected student"}</Box>
                  <Button variant="outline" size="sm" onClick={() => { setNewIncident((prev) => ({ ...prev, studentId: "" })); setSelectedStudentName(""); }}>Change</Button>
                </Box>
              ) : (
                <>
                  <Input value={incidentSearch} onChange={(e) => setIncidentSearch(e.target.value)} placeholder="Search by name or admission number" sx={{ mt: 0.5 }} aria-label="Search students" />
                  {incidentSearch && incidentStudents && incidentStudents.length > 0 && (
                    <Box sx={{ mt: 0.5, maxHeight: 180, overflowY: 'auto', border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      {incidentStudents.map((student: BoardingStudent) => (
                        <Box key={student.id} role="button" tabIndex={0} onClick={() => selectIncidentStudent(student)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') selectIncidentStudent(student); }} sx={{ display: 'flex', flexDirection: 'column', p: 1, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}>
                          <Box component="span" sx={{ fontWeight: 500 }}>{student.first_name} {student.last_name}</Box>
                          <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{student.admission_number}</Box>
                        </Box>
                      ))}
                    </Box>
                  )}
                  {incidentSearch && incidentStudents && incidentStudents.length === 0 && (<Box sx={{ mt: 0.5, fontSize: '0.75rem', color: 'text.secondary' }}>No students found matching "{incidentSearch}"</Box>)}
                </>
              )}
            </div>
            <div><Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Issue Type</Box><Select value={newIncident.type} onValueChange={(value) => setNewIncident({ ...newIncident, type: value })}><SelectTrigger sx={{ mt: 0.5 }}><SelectValue placeholder="Select type" /></SelectTrigger><SelectContent><SelectItem value="health">Health Concern</SelectItem><SelectItem value="behavioral">Behavioral Issue</SelectItem><SelectItem value="emotional">Emotional Support</SelectItem><SelectItem value="academic">Academic Stress</SelectItem><SelectItem value="social">Social Issue</SelectItem><SelectItem value="other">Other</SelectItem></SelectContent></Select></div>
            <div><Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Description</Box><Textarea value={newIncident.description} onChange={(e) => setNewIncident({ ...newIncident, description: e.target.value })} placeholder="Describe the issue..." sx={{ mt: 0.5 }} /></div>
          </Box>
          <DialogFooter><Button variant="outline" onClick={closeIncidentDialog}>Cancel</Button><Button onClick={handleCreate} disabled={createWelfareMutation.isPending || !newIncident.studentId || !newIncident.type || !newIncident.description}>{createWelfareMutation.isPending ? "Saving..." : "Submit Report"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
