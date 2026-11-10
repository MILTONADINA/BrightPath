import { useState } from "react";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import HomeIcon from "@mui/icons-material/Home";
import KingBedIcon from "@mui/icons-material/KingBed";
import LightModeIcon from "@mui/icons-material/LightMode";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import WarningIcon from "@mui/icons-material/Warning";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { useWardenStats, useBoardingHouses, usePendingAllocations, useHostelAttendance, useApproveAllocation, useCreateAllocation, BoardingHouse, BoardingAllocation, AttendanceRecord, CreateAllocationInput } from "@/hooks/useWarden";
import { useStudents } from "@/hooks/queries/useStudents";

import Box from "@mui/material/Box";
import {  } from "@mui/material";

export default function WardenDashboard() {

  const [activeTab, setActiveTab] = useState("hostels");
  const [isAllocationDialogOpen, setIsAllocationDialogOpen] = useState(false);
  const [newAllocation, setNewAllocation] = useState<Omit<CreateAllocationInput, 'academicYearId'>>({ studentId: "", hostelId: "", roomNumber: "" });

  const { data: stats, isLoading, error } = useWardenStats();
  const { data: hostels, isLoading: hostelsLoading, error: hostelError } = useBoardingHouses();
  const { data: pendingAllocations, error: pendingError } = usePendingAllocations();
  const { data: attendanceRecords, error: attendanceError } = useHostelAttendance();
  // Student picker source — studentId must hold a real student UUID (the backend
  // CreateBoardingAllocationDto declares studentId as @IsUUID, so warden-typed
  // free text would always 400). See form-field-mapping finding.
  const { data: students } = useStudents();

  const approveMutation = useApproveAllocation();
  const createMutation = useCreateAllocation();

  const handleCreate = () => { createMutation.mutate(newAllocation, { onSuccess: () => { setIsAllocationDialogOpen(false); setNewAllocation({ studentId: "", hostelId: "", roomNumber: "" }); } }); };

  const statCards = [
    { label: "Hostels", value: stats?.hostels || 0, icon: HomeIcon, color: "text-blue-600" },
    { label: "Total Capacity", value: stats?.capacity || 0, icon: KingBedIcon, color: "text-green-600" },
    { label: "Current Occupancy", value: stats?.occupancy || 0, icon: PeopleIcon, color: "text-purple-600" },
    { label: "Pending Requests", value: stats?.pendingRequests || 0, icon: AssignmentTurnedInIcon, color: "text-orange-600" },
  ];

  if (error || hostelError || pendingError || attendanceError) {
     return <ErrorState error={error || hostelError || pendingError || attendanceError} title="Error loading data" message="Please try again later." />;
  }

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div><Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Warden Dashboard</Box><Box component="p" sx={{ color: 'text.secondary' }}>Hostel allocation, attendance tracking, and residence management</Box></div>
        <Box sx={{ display: 'flex', gap: 1 }}><Button variant="outline" disabled title="Roll call recording coming soon" aria-label="Night Roll Call (coming soon)"><DarkModeIcon sx={{ mr: 1, height: 16, width: 16 }} />Night Roll Call</Button><Button onClick={() => setIsAllocationDialogOpen(true)}><PersonAddIcon sx={{ mr: 1, height: 16, width: 16 }} />Allocate Student</Button></Box>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(4, 1fr)' } }}>{statCards.map((stat) => (<Card key={stat.label}><CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle><stat.icon sx={{ fontSize: 16 }} /></CardHeader><CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{isLoading ? "..." : stat.value}</Box>{stat.label === "Current Occupancy" && stats && (<Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{stats.capacity ? Math.round((stats.occupancy / stats.capacity) * 100) : 0}% of capacity</Box>)}</CardContent></Card>))}</Box>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList><TabsTrigger value="hostels">Hostels</TabsTrigger><TabsTrigger value="allocations">Allocations</TabsTrigger><TabsTrigger value="attendance">Attendance</TabsTrigger><TabsTrigger value="reports">Reports</TabsTrigger></TabsList>

        <TabsContent value="hostels" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><HomeIcon sx={{ height: 20, width: 20 }} />Hostel Overview</CardTitle><CardDescription>Occupancy by hostel</CardDescription></CardHeader>
            <CardContent>{hostelsLoading ? <p>Loading hostels...</p> : hostels && hostels.length > 0 ? (<Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>{hostels.map((hostel: BoardingHouse) => { const activeAllocations = hostel.boarding_allocations?.filter(a => a.status === "active").length || 0; const occupancyPercent = hostel.capacity ? Math.round((activeAllocations / hostel.capacity) * 100) : 0; return (<Box key={hostel.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}><Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}><div><Box component="h4" sx={{ fontWeight: 500 }}>{hostel.name}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textTransform: 'capitalize' }}>{hostel.gender} • {hostel.floor_count || 1} floor(s)</Box></div><Badge variant={occupancyPercent >= 95 ? "destructive" : occupancyPercent >= 80 ? "secondary" : "default"}>{occupancyPercent}%</Badge></Box><Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}><span>Occupied</span><Box component="span" sx={{ fontWeight: 500 }}>{activeAllocations} / {hostel.capacity}</Box></Box><Box sx={{ height: '8px', bgcolor: 'action.hover', borderRadius: '9999px', overflow: 'hidden' }}><Box sx={{ height: '100%', bgcolor: occupancyPercent >= 95 ? 'error.main' : occupancyPercent >= 80 ? 'warning.main' : 'success.main', width: `${occupancyPercent}%` }} /></Box><Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{hostel.capacity - activeAllocations} beds available</Box></Box></Box>); })}</Box>) : (
                <EmptyState icon={HomeIcon} title="No hostels configured" description="Add hostels to manage allocations." />
            )}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="allocations">
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><AssignmentTurnedInIcon sx={{ height: 20, width: 20 }} />Pending Allocation Requests</CardTitle><CardDescription>Review and approve hostel requests</CardDescription></CardHeader>
            <CardContent>{pendingAllocations && pendingAllocations.length > 0 ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>{pendingAllocations.map((allocation: BoardingAllocation) => (<Box key={allocation.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}><div><Box component="p" sx={{ fontWeight: 500 }}>{allocation.students?.first_name} {allocation.students?.last_name}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{allocation.students?.admission_number} • {allocation.boarding_houses?.name}{allocation.room_number && ` • Room ${allocation.room_number}`}</Box><Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Requested: {format(new Date(allocation.created_at), "PP")}</Box></div><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Button size="sm" variant="outline" onClick={() => approveMutation.mutate({ allocationId: allocation.id, approved: false })}>Reject</Button><Button size="sm" onClick={() => approveMutation.mutate({ allocationId: allocation.id, approved: true })}><CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />Approve</Button></Box></Box>))}</Box>) : (
                <EmptyState icon={CheckCircleIcon} title="No pending allocation requests" description="All requests have been processed." />
            )}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attendance">
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><LightModeIcon sx={{ height: 20, width: 20 }} />Today's Attendance</CardTitle><CardDescription>Morning and evening roll call</CardDescription></CardHeader>
            <CardContent><Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' }, mb: 3 }}><Button variant="outline" disabled title="Roll call recording coming soon" aria-label="Morning Roll Call (coming soon)" sx={{ height: 64, flexDirection: 'column' }}><LightModeIcon sx={{ height: 24, width: 24, mb: 0.5 }} /><span>Morning Roll Call</span></Button><Button variant="outline" disabled title="Roll call recording coming soon" aria-label="Evening Roll Call (coming soon)" sx={{ height: 64, flexDirection: 'column' }}><DarkModeIcon sx={{ height: 24, width: 24, mb: 0.5 }} /><span>Evening Roll Call</span></Button></Box>{attendanceRecords && attendanceRecords.length > 0 ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>{attendanceRecords.map((record: AttendanceRecord) => (<Box key={record.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}><div><Box component="p" sx={{ fontWeight: 500 }}>{record.students?.first_name} {record.students?.last_name}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{format(new Date(record.marked_at), "h:mm a")}</Box></div><Badge variant={record.status === "present" ? "default" : "destructive"}>{record.status}</Badge></Box>))}</Box>) : (
                <EmptyState icon={AssignmentTurnedInIcon} title="No attendance records" description="No attendance has been marked today." />
            )}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <Card><CardHeader><CardTitle>Reports</CardTitle><CardDescription>Generate hostel management reports</CardDescription></CardHeader>
            <CardContent><Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}><Button variant="outline" disabled title="Report export coming soon" aria-label="Occupancy Report (coming soon)" sx={{ height: 80, flexDirection: 'column' }}><KingBedIcon sx={{ height: 24, width: 24, mb: 1 }} />Occupancy Report</Button><Button variant="outline" disabled title="Report export coming soon" aria-label="Attendance Summary (coming soon)" sx={{ height: 80, flexDirection: 'column' }}><AssignmentTurnedInIcon sx={{ height: 24, width: 24, mb: 1 }} />Attendance Summary</Button><Button variant="outline" disabled title="Report export coming soon" aria-label="Incident Report (coming soon)" sx={{ height: 80, flexDirection: 'column' }}><WarningIcon sx={{ height: 24, width: 24, mb: 1 }} />Incident Report</Button></Box></CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isAllocationDialogOpen} onOpenChange={setIsAllocationDialogOpen}>
        <DialogContent><DialogHeader><DialogTitle>Allocate Student to Hostel</DialogTitle><DialogDescription>Assign a student to a hostel room</DialogDescription></DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div><Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Student</Box><Select value={newAllocation.studentId} onValueChange={(value) => setNewAllocation({ ...newAllocation, studentId: value })}><SelectTrigger sx={{ mt: 0.5 }}><SelectValue placeholder="Select student" /></SelectTrigger><SelectContent>{students?.map((student) => (<SelectItem key={student.id} value={student.id}>{student.first_name} {student.last_name}{student.admission_number ? ` - ${student.admission_number}` : ""}</SelectItem>))}</SelectContent></Select></div>
            <div><Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Hostel</Box><Select value={newAllocation.hostelId} onValueChange={(value) => setNewAllocation({ ...newAllocation, hostelId: value })}><SelectTrigger sx={{ mt: 0.5 }}><SelectValue placeholder="Select hostel" /></SelectTrigger><SelectContent>{hostels?.map((hostel: BoardingHouse) => (<SelectItem key={hostel.id} value={hostel.id}>{hostel.name} ({hostel.gender})</SelectItem>))}</SelectContent></Select></div>
            <div><Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Room Number</Box><Input value={newAllocation.roomNumber} onChange={(e) => setNewAllocation({ ...newAllocation, roomNumber: e.target.value })} placeholder="e.g., 101" sx={{ mt: 0.5 }} /></div>
          </Box>
          <DialogFooter><Button variant="outline" onClick={() => setIsAllocationDialogOpen(false)}>Cancel</Button><Button onClick={handleCreate} disabled={createMutation.isPending || !newAllocation.studentId || !newAllocation.hostelId}>{createMutation.isPending ? "Allocating..." : "Allocate"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
