import { useState } from "react";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import HomeIcon from "@mui/icons-material/Home";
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
import { useTranslation } from "react-i18next";

export default function WardenDashboard() {
  const { t } = useTranslation('pages');
  const [activeTab, setActiveTab] = useState("hostels");
  const [isAllocationDialogOpen, setIsAllocationDialogOpen] = useState(false);
  const [newAllocation, setNewAllocation] = useState<Omit<CreateAllocationInput, 'academicYearId'>>({ studentId: "", hostelId: "", roomNumber: "" });

  const { data: stats, isLoading, error: statsError } = useWardenStats();
  const { data: hostels, isLoading: hostelsLoading, error: hostelError } = useBoardingHouses();
  const { data: pendingAllocations, error: pendingError } = usePendingAllocations();
  const { data: attendanceRecords, error: attendanceError } = useHostelAttendance();

  const approveMutation = useApproveAllocation();
  const createMutation = useCreateAllocation();

  const handleCreate = () => { createMutation.mutate(newAllocation, { onSuccess: () => { setIsAllocationDialogOpen(false); setNewAllocation({ studentId: "", hostelId: "", roomNumber: "" }); } }); };

  const statCards = [
    { label: "Hostels", value: stats?.hostels || 0, icon: HomeIcon, color: "text-blue-600" },
    { label: "Total Capacity", value: stats?.capacity || 0, icon: Bed, color: "text-green-600" },
    { label: "Current Occupancy", value: stats?.occupancy || 0, icon: PeopleIcon, color: "text-purple-600" },
    { label: "Pending Requests", value: stats?.pendingRequests || 0, icon: AssignmentTurnedInIcon, color: "text-orange-600" },
  ];

  if (error || hostelError || pendingError || attendanceError) {
     return <ErrorState error={error || hostelError || pendingError || attendanceError} title="Error loading data" message="Please try again later." />;
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-start">
        <div><h1 className="text-3xl font-bold tracking-tight">Warden Dashboard</h1><p className="text-muted-foreground">Hostel allocation, attendance tracking, and residence management</p></div>
        <div className="flex gap-2"><Button variant="outline"><DarkModeIcon className="mr-2 h-4 w-4" />Night Roll Call</Button><Button onClick={() => setIsAllocationDialogOpen(true)}><PersonAddIcon className="mr-2 h-4 w-4" />Allocate Student</Button></div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">{statCards.map((stat) => (<Card key={stat.label}><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">{stat.label}</CardTitle><stat.icon className={`h-4 w-4 ${stat.color}`} /></CardHeader><CardContent><div className="text-2xl font-bold">{isLoading ? "..." : stat.value}</div>{stat.label === "Current Occupancy" && stats && (<p className="text-xs text-muted-foreground">{stats.capacity ? Math.round((stats.occupancy / stats.capacity) * 100) : 0}% of capacity</p>)}</CardContent></Card>))}</div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList><TabsTrigger value="hostels">Hostels</TabsTrigger><TabsTrigger value="allocations">Allocations</TabsTrigger><TabsTrigger value="attendance">Attendance</TabsTrigger><TabsTrigger value="reports">Reports</TabsTrigger></TabsList>

        <TabsContent value="hostels" className="space-y-4">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><HomeIcon className="h-5 w-5" />Hostel Overview</CardTitle><CardDescription>Occupancy by hostel</CardDescription></CardHeader>
            <CardContent>{hostelsLoading ? <p>Loading hostels...</p> : hostels && hostels.length > 0 ? (<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{hostels.map((hostel: BoardingHouse) => { const activeAllocations = hostel.boarding_allocations?.filter(a => a.status === "active").length || 0; const occupancyPercent = hostel.capacity ? Math.round((activeAllocations / hostel.capacity) * 100) : 0; return (<div key={hostel.id} className="border rounded-lg p-4"><div className="flex justify-between items-start mb-2"><div><h4 className="font-medium">{hostel.name}</h4><p className="text-sm text-muted-foreground capitalize">{hostel.gender} • {hostel.floor_count || 1} floor(s)</p></div><Badge variant={occupancyPercent >= 95 ? "destructive" : occupancyPercent >= 80 ? "secondary" : "default"}>{occupancyPercent}%</Badge></div><div className="space-y-2"><div className="flex justify-between text-sm"><span>Occupied</span><span className="font-medium">{activeAllocations} / {hostel.capacity}</span></div><div className="h-2 bg-muted rounded-full overflow-hidden"><div className={`h-full ${occupancyPercent >= 95 ? "bg-red-500" : occupancyPercent >= 80 ? "bg-yellow-500" : "bg-green-500"}`} style={{ width: `${occupancyPercent}%` }} /></div><div className="text-sm text-muted-foreground">{hostel.capacity - activeAllocations} beds available</div></div></div>); })}</div>) : (
                <EmptyState Icon={HomeIcon} title="No hostels configured" description="Add hostels to manage allocations." />
            )}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="allocations">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><AssignmentTurnedInIcon className="h-5 w-5" />Pending Allocation Requests</CardTitle><CardDescription>Review and approve hostel requests</CardDescription></CardHeader>
            <CardContent>{pendingAllocations && pendingAllocations.length > 0 ? (<div className="space-y-3">{pendingAllocations.map((allocation: BoardingAllocation) => (<div key={allocation.id} className="flex items-center justify-between p-4 border rounded-lg"><div><p className="font-medium">{allocation.students?.first_name} {allocation.students?.last_name}</p><p className="text-sm text-muted-foreground">{allocation.students?.admission_number} • {allocation.boarding_houses?.name}{allocation.room_number && ` • Room ${allocation.room_number}`}</p><p className="text-xs text-muted-foreground">Requested: {format(new Date(allocation.created_at), "PP")}</p></div><div className="flex items-center gap-2"><Button size="sm" variant="outline" onClick={() => approveMutation.mutate({ allocationId: allocation.id, approved: false })}>Reject</Button><Button size="sm" onClick={() => approveMutation.mutate({ allocationId: allocation.id, approved: true })}><CheckCircleIcon className="h-4 w-4 mr-1" />Approve</Button></div></div>))}</div>) : (
                <EmptyState Icon={CheckCircleIcon} title="No pending allocation requests" description="All requests have been processed." />
            )}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attendance">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><LightModeIcon className="h-5 w-5" />Today's Attendance</CardTitle><CardDescription>Morning and evening roll call</CardDescription></CardHeader>
            <CardContent><div className="grid gap-4 md:grid-cols-2 mb-6"><Button variant="outline" className="h-16 flex-col"><LightModeIcon className="h-6 w-6 mb-1" /><span>Morning Roll Call</span></Button><Button variant="outline" className="h-16 flex-col"><DarkModeIcon className="h-6 w-6 mb-1" /><span>Evening Roll Call</span></Button></div>{attendanceRecords && attendanceRecords.length > 0 ? (<div className="space-y-2">{attendanceRecords.map((record: AttendanceRecord) => (<div key={record.id} className="flex items-center justify-between p-3 border rounded-lg"><div><p className="font-medium">{record.students?.first_name} {record.students?.last_name}</p><p className="text-sm text-muted-foreground">{format(new Date(record.marked_at), "h:mm a")}</p></div><Badge variant={record.status === "present" ? "default" : "destructive"}>{record.status}</Badge></div>))}</div>) : (
                <EmptyState Icon={AssignmentTurnedInIcon} title="No attendance records" description="No attendance has been marked today." />
            )}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <Card><CardHeader><CardTitle>Reports</CardTitle><CardDescription>Generate hostel management reports</CardDescription></CardHeader>
            <CardContent><div className="grid gap-4 md:grid-cols-3"><Button variant="outline" className="h-20 flex-col"><Bed className="h-6 w-6 mb-2" />Occupancy Report</Button><Button variant="outline" className="h-20 flex-col"><AssignmentTurnedInIcon className="h-6 w-6 mb-2" />Attendance Summary</Button><Button variant="outline" className="h-20 flex-col"><WarningIcon className="h-6 w-6 mb-2" />Incident Report</Button></div></CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isAllocationDialogOpen} onOpenChange={setIsAllocationDialogOpen}>
        <DialogContent><DialogHeader><DialogTitle>Allocate Student to Hostel</DialogTitle><DialogDescription>Assign a student to a hostel room</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div><label className="text-sm font-medium">Student ID</label><Input value={newAllocation.studentId} onChange={(e) => setNewAllocation({ ...newAllocation, studentId: e.target.value })} placeholder="Enter student ID" className="mt-1" /></div>
            <div><label className="text-sm font-medium">Hostel</label><Select value={newAllocation.hostelId} onValueChange={(value) => setNewAllocation({ ...newAllocation, hostelId: value })}><SelectTrigger className="mt-1"><SelectValue placeholder="Select hostel" /></SelectTrigger><SelectContent>{hostels?.map((hostel: BoardingHouse) => (<SelectItem key={hostel.id} value={hostel.id}>{hostel.name} ({hostel.gender})</SelectItem>))}</SelectContent></Select></div>
            <div><label className="text-sm font-medium">Room Number</label><Input value={newAllocation.roomNumber} onChange={(e) => setNewAllocation({ ...newAllocation, roomNumber: e.target.value })} placeholder="e.g., 101" className="mt-1" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsAllocationDialogOpen(false)}>Cancel</Button><Button onClick={handleCreate} disabled={createMutation.isPending || !newAllocation.studentId || !newAllocation.hostelId}>{createMutation.isPending ? "Allocating..." : "Allocate"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
