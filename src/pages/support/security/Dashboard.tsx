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
import Box from "@mui/material/Box";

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
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Security Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>Visitor management, gate passes, and incident tracking</Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline">
            <AssignmentIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Reports
          </Button>
          <Button onClick={() => setIsCheckInDialogOpen(true)}>
            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Check In Visitor
          </Button>
        </Box>
      </Box>

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{statsLoading ? "..." : stat.value}</Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="visitors">Visitors</TabsTrigger>
          <TabsTrigger value="passes">Gate Passes</TabsTrigger>
          <TabsTrigger value="incidents">Incidents</TabsTrigger>
          <TabsTrigger value="logs">Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="visitors" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <PeopleIcon sx={{ height: 20, width: 20 }} />
                    Current Visitors
                  </CardTitle>
                  <CardDescription>Currently on-site</CardDescription>
                </div>
                <Box sx={{ position: 'relative' }}>
                  <SearchIcon className="top-2.5" sx={{ position: 'absolute', left: 8, height: 16, width: 16, color: 'text.secondary' }} />
                  <Input
                    placeholder="Search visitors..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    sx={{ pl: 4, width: 288 }}
                  />
                </Box>
              </Box>
            </CardHeader>
            <CardContent>
              {visitorsLoading ? (
                <p>Loading visitors...</p>
              ) : filteredVisitors && filteredVisitors.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {filteredVisitors.map((visitor: VisitorLog) => (
                    <Box key={visitor.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <HowToRegIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
                        <div>
                          <Box component="p" sx={{ fontWeight: 500 }}>{visitor.visitor_name}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {visitor.purpose} • Visiting: {visitor.visiting}
                          </Box>
                          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            In: {format(new Date(visitor.check_in_time), "p")}
                            {visitor.badge_number && ` • Badge: ${visitor.badge_number}`}
                          </Box>
                        </div>
                      </Box>
                      <Button size="sm" variant="outline" onClick={() => checkOutMutation.mutate(visitor.id)}>
                        <LogoutIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                        Check Out
                      </Button>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <SecurityIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No visitors currently on-site</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="passes">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AssignmentIcon sx={{ height: 20, width: 20 }} />
                Pending Gate Passes
              </CardTitle>
              <CardDescription>Requests awaiting approval</CardDescription>
            </CardHeader>
            <CardContent>
              {gatePasses && gatePasses.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {gatePasses.map((pass: GatePass) => (
                    <Box key={pass.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500, textTransform: 'capitalize' }}>{pass.pass_type} Pass</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{pass.reason}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {format(new Date(pass.created_at), "PP p")}
                        </Box>
                      </div>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Button size="sm" variant="outline" onClick={() => processPassMutation.mutate({ passId: pass.id, status: 'rejected' })}>
                          Reject
                        </Button>
                        <Button size="sm" onClick={() => processPassMutation.mutate({ passId: pass.id, status: 'approved' })}>
                          Approve
                        </Button>
                      </Box>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <AssignmentIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No pending gate passes</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="incidents">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <WarningIcon sx={{ height: 20, width: 20 }} />
                Recent Incidents
              </CardTitle>
              <CardDescription>Security incidents and reports</CardDescription>
            </CardHeader>
            <CardContent>
              {incidents && incidents.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {incidents.map((incident) => (
                    <div key={incident.id} className={`flex items-center justify-between p-4 border rounded-lg ${incident.severity === 'critical' ? 'border-red-200 bg-red-50' : ''}`}>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>{incident.title}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{incident.incident_type} • {incident.location}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{format(new Date(incident.created_at), "PP p")}</Box>
                      </div>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Badge variant={incident.severity === 'critical' ? 'destructive' : 'outline'}>{incident.severity}</Badge>
                        <Badge variant="secondary">{incident.status}</Badge>
                      </Box>
                    </div>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <SecurityIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, color: 'success.main' }} />
                  <Box component="p" sx={{ fontWeight: 500 }}>No incidents reported</Box>
                </Box>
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
              <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <AccessTimeIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Visitor History
                </Button>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <AssignmentIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Pass History
                </Button>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <WarningIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Incident Reports
                </Button>
              </Box>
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
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Visitor Name</label>
              <Input
                value={newVisitor.visitor_name}
                onChange={(e) => setNewVisitor({ ...newVisitor, visitor_name: e.target.value })}
                placeholder="Full name"
                sx={{ mt: 0.5 }}
              />
            </div>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Phone Number</label>
              <Input
                value={newVisitor.visitor_phone}
                onChange={(e) => setNewVisitor({ ...newVisitor, visitor_phone: e.target.value })}
                placeholder="Contact number"
                sx={{ mt: 0.5 }}
              />
            </div>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Purpose of Visit</label>
              <Select
                value={newVisitor.purpose}
                onValueChange={(value) => setNewVisitor({ ...newVisitor, purpose: value })}
              >
                <SelectTrigger sx={{ mt: 0.5 }}>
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
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Visiting</label>
              <Input
                value={newVisitor.visiting}
                onChange={(e) => setNewVisitor({ ...newVisitor, visiting: e.target.value })}
                placeholder="Person/Department to visit"
                sx={{ mt: 0.5 }}
              />
            </div>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Vehicle Registration (Optional)</label>
              <Input
                value={newVisitor.vehicle_registration}
                onChange={(e) => setNewVisitor({ ...newVisitor, vehicle_registration: e.target.value })}
                placeholder="License plate"
                sx={{ mt: 0.5 }}
              />
            </div>
          </Box>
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
    </Box>
  );
}
