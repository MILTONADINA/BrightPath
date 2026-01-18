import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import AssignmentIcon from "@mui/icons-material/Assignment";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import LoginIcon from "@mui/icons-material/Login";
import LogoutIcon from "@mui/icons-material/Logout";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import SecurityIcon from "@mui/icons-material/Security";
import WarningIcon from "@mui/icons-material/Warning";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format } from "date-fns";
import {
  useSecurityStats,
  useCurrentVisitors,
  useGatePasses,
  useSecurityIncidents,
  useCheckInVisitor,
  useCheckOutVisitor,
  useProcessGatePass,
  VisitorLog,
  GatePass,
  CheckInVisitorInput,
} from "@/hooks/useSecurity";
import { useTranslation } from "react-i18next";

export default function SecurityDashboard() {
  const { t } = useTranslation('pages');
  const [activeTab, setActiveTab] = useState("visitors");
  const [searchTerm, setSearchTerm] = useState("");
  const [isCheckInDialogOpen, setIsCheckInDialogOpen] = useState(false);
  const [newVisitor, setNewVisitor] = useState<CheckInVisitorInput>({
    visitor_name: "",
    visitor_phone: "",
    purpose: "",
    visiting: "",
    vehicle_registration: "",
  });

  // Use hooks
  const { data: stats, isLoading: statsLoading, error: statsError } = useSecurityStats();
  const { data: visitors, isLoading: visitorsLoading, error: visitorsError } = useCurrentVisitors();
  const { data: gatePasses, error: gatePassesError } = useGatePasses('pending');
  const { data: incidents, error: incidentsError } = useSecurityIncidents(20);

  const checkInMutation = useCheckInVisitor();
  const checkOutMutation = useCheckOutVisitor();
  const processPassMutation = useProcessGatePass();

  const handleCheckIn = () => {
    checkInMutation.mutate(newVisitor, {
      onSuccess: () => {
        setIsCheckInDialogOpen(false);
        setNewVisitor({ visitor_name: "", visitor_phone: "", purpose: "", visiting: "", vehicle_registration: "" });
      },
    });
  };

  // Filter visitors by search
  const filteredVisitors = visitors?.filter((v) =>
    searchTerm ? v.visitor_name.toLowerCase().includes(searchTerm.toLowerCase()) : true
  );

  const statCards = [
    { label: "Today's Check-ins", value: stats?.todayCheckIns || 0, icon: LoginIcon, color: "text-blue-600" },
    { label: "Currently On-site", value: stats?.onSite || 0, icon: PeopleIcon, color: "text-green-600" },
    { label: "Pending Passes", value: stats?.pendingPasses || 0, icon: AssignmentIcon, color: "text-yellow-600" },
    { label: "Incidents Today", value: stats?.incidents || 0, icon: WarningIcon, color: "text-red-600" },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Security Dashboard</h1>
          <p className="text-muted-foreground">Visitor management, gate passes, and incident tracking</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <AssignmentIcon className="mr-2 h-4 w-4" />
            Reports
          </Button>
          <Button onClick={() => setIsCheckInDialogOpen(true)}>
            <AddIcon className="mr-2 h-4 w-4" />
            Check In Visitor
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{statsLoading ? "..." : stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="visitors">Visitors</TabsTrigger>
          <TabsTrigger value="passes">Gate Passes</TabsTrigger>
          <TabsTrigger value="incidents">Incidents</TabsTrigger>
          <TabsTrigger value="logs">Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="visitors" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <PeopleIcon className="h-5 w-5" />
                    Current Visitors
                  </CardTitle>
                  <CardDescription>Currently on-site</CardDescription>
                </div>
                <div className="relative">
                  <SearchIcon className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search visitors..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8 w-72"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {visitorsLoading ? (
                <p>Loading visitors...</p>
              ) : filteredVisitors && filteredVisitors.length > 0 ? (
                <div className="space-y-3">
                  {filteredVisitors.map((visitor: VisitorLog) => (
                    <div key={visitor.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <HowToRegIcon className="h-5 w-5 text-green-600" />
                        <div>
                          <p className="font-medium">{visitor.visitor_name}</p>
                          <p className="text-sm text-muted-foreground">
                            {visitor.purpose} • Visiting: {visitor.visiting}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            In: {format(new Date(visitor.check_in_time), "p")}
                            {visitor.badge_number && ` • Badge: ${visitor.badge_number}`}
                          </p>
                        </div>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => checkOutMutation.mutate(visitor.id)}>
                        <LogoutIcon className="h-4 w-4 mr-1" />
                        Check Out
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <SecurityIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No visitors currently on-site</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="passes">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AssignmentIcon className="h-5 w-5" />
                Pending Gate Passes
              </CardTitle>
              <CardDescription>Requests awaiting approval</CardDescription>
            </CardHeader>
            <CardContent>
              {gatePasses && gatePasses.length > 0 ? (
                <div className="space-y-3">
                  {gatePasses.map((pass: GatePass) => (
                    <div key={pass.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <p className="font-medium capitalize">{pass.pass_type} Pass</p>
                        <p className="text-sm text-muted-foreground">{pass.reason}</p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(pass.created_at), "PP p")}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="outline" onClick={() => processPassMutation.mutate({ passId: pass.id, status: 'rejected' })}>
                          Reject
                        </Button>
                        <Button size="sm" onClick={() => processPassMutation.mutate({ passId: pass.id, status: 'approved' })}>
                          Approve
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <AssignmentIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No pending gate passes</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="incidents">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <WarningIcon className="h-5 w-5" />
                Recent Incidents
              </CardTitle>
              <CardDescription>Security incidents and reports</CardDescription>
            </CardHeader>
            <CardContent>
              {incidents && incidents.length > 0 ? (
                <div className="space-y-3">
                  {incidents.map((incident) => (
                    <div key={incident.id} className={`flex items-center justify-between p-4 border rounded-lg ${incident.severity === 'critical' ? 'border-red-200 bg-red-50' : ''}`}>
                      <div>
                        <p className="font-medium">{incident.title}</p>
                        <p className="text-sm text-muted-foreground">{incident.incident_type} • {incident.location}</p>
                        <p className="text-xs text-muted-foreground">{format(new Date(incident.created_at), "PP p")}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={incident.severity === 'critical' ? 'destructive' : 'outline'}>{incident.severity}</Badge>
                        <Badge variant="secondary">{incident.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <SecurityIcon className="h-12 w-12 mx-auto mb-2 text-green-500" />
                  <p className="font-medium">No incidents reported</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logs">
          <Card>
            <CardHeader>
              <CardTitle>Activity Logs</CardTitle>
              <CardDescription>Security activity history</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <Button variant="outline" className="h-20 flex-col">
                  <AccessTimeIcon className="h-6 w-6 mb-2" />
                  Visitor History
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <AssignmentIcon className="h-6 w-6 mb-2" />
                  Pass History
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <WarningIcon className="h-6 w-6 mb-2" />
                  Incident Reports
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Check In Dialog */}
      <Dialog open={isCheckInDialogOpen} onOpenChange={setIsCheckInDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Visitor Check-In</DialogTitle>
            <DialogDescription>Register a new visitor</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Visitor Name</label>
              <Input
                value={newVisitor.visitor_name}
                onChange={(e) => setNewVisitor({ ...newVisitor, visitor_name: e.target.value })}
                placeholder="Full name"
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Phone Number</label>
              <Input
                value={newVisitor.visitor_phone}
                onChange={(e) => setNewVisitor({ ...newVisitor, visitor_phone: e.target.value })}
                placeholder="Contact number"
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Purpose of Visit</label>
              <Select
                value={newVisitor.purpose}
                onValueChange={(value) => setNewVisitor({ ...newVisitor, purpose: value })}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select purpose" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="meeting">Meeting</SelectItem>
                  <SelectItem value="delivery">Delivery</SelectItem>
                  <SelectItem value="parent">Parent/Guardian</SelectItem>
                  <SelectItem value="contractor">Contractor</SelectItem>
                  <SelectItem value="interview">Interview</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Visiting</label>
              <Input
                value={newVisitor.visiting}
                onChange={(e) => setNewVisitor({ ...newVisitor, visiting: e.target.value })}
                placeholder="Person/Department to visit"
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Vehicle Registration (Optional)</label>
              <Input
                value={newVisitor.vehicle_registration}
                onChange={(e) => setNewVisitor({ ...newVisitor, vehicle_registration: e.target.value })}
                placeholder="License plate"
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCheckInDialogOpen(false)}>Cancel</Button>
            <Button
              onClick={handleCheckIn}
              disabled={checkInMutation.isPending || !newVisitor.visitor_name || !newVisitor.purpose}
            >
              {checkInMutation.isPending ? "Checking In..." : "Check In"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
