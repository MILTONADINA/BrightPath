import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DesktopWindowsIcon from "@mui/icons-material/DesktopWindows";
import HelpIcon from "@mui/icons-material/Help";
import LaptopIcon from "@mui/icons-material/Laptop";
import SecurityIcon from "@mui/icons-material/Security";
import WarningIcon from "@mui/icons-material/Warning";
import WifiIcon from "@mui/icons-material/Wifi";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
  useITStats,
  useITTickets,
  useITDevices,
  useCreateITTicket,
  useUpdateITTicketStatus,
  ITTicket,
  ITDevice,
  CreateITTicketInput,
} from "@/hooks/useITSupport";
import { useTranslation } from "react-i18next";

export default function ITSupportDashboard() {
  const { t } = useTranslation('pages');
  const [activeTab, setActiveTab] = useState("tickets");
  const [isTicketDialogOpen, setIsTicketDialogOpen] = useState(false);
  const [newTicket, setNewTicket] = useState<CreateITTicketInput>({
    title: "",
    category: "",
    priority: "normal",
    description: "",
    requested_by: "",
  });

  // Use hooks
  const { data: stats, isLoading: statsLoading, error: statsError } = useITStats();
  const { data: tickets, isLoading: ticketsLoading, error: ticketsError } = useITTickets(30);
  const { data: devices, error: devicesError } = useITDevices();

  const createTicketMutation = useCreateITTicket();
  const updateStatusMutation = useUpdateITTicketStatus();

  const handleCreateTicket = () => {
    createTicketMutation.mutate(newTicket, {
      onSuccess: () => {
        setIsTicketDialogOpen(false);
        setNewTicket({ title: "", category: "", priority: "normal", description: "", requested_by: "" });
      },
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "resolved": return <Badge className="bg-green-100 text-green-800">Resolved</Badge>;
      case "in_progress": return <Badge className="bg-blue-100 text-blue-800">In Progress</Badge>;
      case "open": return <Badge className="bg-yellow-100 text-yellow-800">Open</Badge>;
      case "on_hold": return <Badge className="bg-gray-100 text-gray-800">On Hold</Badge>;
      default: return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case "critical": return <Badge variant="destructive">Critical</Badge>;
      case "high": return <Badge className="bg-orange-100 text-orange-800">High</Badge>;
      case "normal": return <Badge variant="outline">Normal</Badge>;
      case "low": return <Badge variant="secondary">Low</Badge>;
      default: return <Badge variant="outline">{priority}</Badge>;
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "hardware": return <LaptopIcon className="h-4 w-4" />;
      case "network": return <WifiIcon className="h-4 w-4" />;
      case "software": return <DesktopWindowsIcon className="h-4 w-4" />;
      case "security": return <SecurityIcon className="h-4 w-4" />;
      case "server": return <ServerIcon className="h-4 w-4" />;
      default: return <HelpIcon className="h-4 w-4" />;
    }
  };

  const statCards = [
    { label: "Open Tickets", value: stats?.openTickets || 0, icon: AccessTimeIcon, color: "text-yellow-600" },
    { label: "Resolved Today", value: stats?.resolvedToday || 0, icon: CheckCircleIcon, color: "text-green-600" },
    { label: "Active Devices", value: stats?.activeDevices || 0, icon: DesktopWindowsIcon, color: "text-blue-600" },
    { label: "Critical Issues", value: stats?.criticalIssues || 0, icon: WarningIcon, color: "text-red-600" },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">IT Support Dashboard</h1>
          <p className="text-muted-foreground">Helpdesk, device management, and network monitoring</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <ServerIcon className="mr-2 h-4 w-4" />
            System Status
          </Button>
          <Button onClick={() => setIsTicketDialogOpen(true)}>
            <AddIcon className="mr-2 h-4 w-4" />
            New Ticket
          </Button>
        </div>
      </div>

      {/* Critical Alert */}
      {stats?.criticalIssues && stats.criticalIssues > 0 && (
        <Card className="border-red-200 bg-red-50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-red-800">
              <WarningIcon className="h-5 w-5" />
              {stats.criticalIssues} Critical Issue{stats.criticalIssues > 1 ? "s" : ""} Open
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" className="bg-white">View Critical</Button>
          </CardContent>
        </Card>
      )}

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
          <TabsTrigger value="tickets">Support Tickets</TabsTrigger>
          <TabsTrigger value="devices">Device Inventory</TabsTrigger>
          <TabsTrigger value="network">Network</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        <TabsContent value="tickets" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HelpIcon className="h-5 w-5" />
                Support Tickets
              </CardTitle>
              <CardDescription>IT helpdesk requests</CardDescription>
            </CardHeader>
            <CardContent>
              {ticketsLoading ? (
                <p>Loading tickets...</p>
              ) : tickets && tickets.length > 0 ? (
                <div className="space-y-3">
                  {tickets.map((ticket: ITTicket) => (
                    <div
                      key={ticket.id}
                      className={`flex items-center justify-between p-4 border rounded-lg ${ticket.priority === "critical" ? "border-red-200 bg-red-50" : ""}`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="mt-1">{getCategoryIcon(ticket.category)}</div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-medium">{ticket.title}</h4>
                            {getStatusBadge(ticket.status)}
                            {getPriorityBadge(ticket.priority)}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {ticket.category} • Ticket #{ticket.id.slice(0, 8)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(ticket.created_at), "PP p")}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {ticket.status === "open" && (
                          <Button size="sm" onClick={() => updateStatusMutation.mutate({ ticketId: ticket.id, status: "in_progress" })}>
                            Start Work
                          </Button>
                        )}
                        {ticket.status === "in_progress" && (
                          <Button size="sm" onClick={() => updateStatusMutation.mutate({ ticketId: ticket.id, status: "resolved" })}>
                            <CheckCircleIcon className="h-4 w-4 mr-1" />
                            Resolve
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <CheckCircleIcon className="h-12 w-12 mx-auto mb-2 text-green-500" />
                  <p className="font-medium">No open tickets</p>
                  <p className="text-sm">All support requests have been resolved</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="devices">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <LaptopIcon className="h-5 w-5" />
                Device Inventory
              </CardTitle>
              <CardDescription>Managed IT assets</CardDescription>
            </CardHeader>
            <CardContent>
              {devices && devices.length > 0 ? (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {devices.map((device: ITDevice) => (
                    <div key={device.id} className="border rounded-lg p-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-medium">{device.name}</h4>
                          <p className="text-sm text-muted-foreground capitalize">{device.type}</p>
                        </div>
                        <Badge variant={device.status === "active" ? "default" : "secondary"}>
                          {device.status}
                        </Badge>
                      </div>
                      <div className="mt-2 text-sm space-y-1">
                        {device.asset_tag && <p className="text-muted-foreground">Asset: {device.asset_tag}</p>}
                        {device.assigned_to && <p className="text-muted-foreground">Assigned: {device.assigned_to}</p>}
                        {device.location && <p className="text-muted-foreground">Location: {device.location}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <LaptopIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No devices registered</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="network">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <WifiIcon className="h-5 w-5" />
                Network Status
              </CardTitle>
              <CardDescription>Connectivity and infrastructure</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2">
                {[
                  { name: "Main Internet", status: "online", speed: "100 Mbps", uptime: "99.9%" },
                  { name: "Backup Line", status: "online", speed: "50 Mbps", uptime: "99.8%" },
                  { name: "Staff WiFi", status: "online", clients: 45, uptime: "99.9%" },
                  { name: "Student WiFi", status: "online", clients: 285, uptime: "99.5%" },
                ].map((network) => (
                  <div key={network.name} className="border rounded-lg p-4">
                    <div className="flex justify-between items-center mb-2">
                      <h4 className="font-medium">{network.name}</h4>
                      <Badge className="bg-green-100 text-green-800">
                        <span className="mr-1">●</span> {network.status}
                      </Badge>
                    </div>
                    <div className="text-sm text-muted-foreground space-y-1">
                      {network.speed && <p>Speed: {network.speed}</p>}
                      {network.clients && <p>Connected: {network.clients} devices</p>}
                      <p>Uptime: {network.uptime}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <SecurityIcon className="h-5 w-5" />
                Security Overview
              </CardTitle>
              <CardDescription>System security and compliance</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <Button variant="outline" className="h-20 flex-col">
                  <SecurityIcon className="h-6 w-6 mb-2" />
                  Security Audit
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <WarningIcon className="h-6 w-6 mb-2" />
                  Threat Alerts
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <DesktopWindowsIcon className="h-6 w-6 mb-2" />
                  Access Logs
                </Button>
              </div>
              <div className="mt-6 space-y-3">
                <h4 className="font-medium">Security Status</h4>
                {[
                  { item: "Firewall", status: "Active", ok: true },
                  { item: "Antivirus Definitions", status: "Up to date", ok: true },
                  { item: "SSL Certificates", status: "Valid (180 days)", ok: true },
                  { item: "Last Backup", status: "Today 03:00 AM", ok: true },
                  { item: "Password Policy", status: "Enforced", ok: true },
                ].map((item) => (
                  <div key={item.item} className="flex items-center justify-between p-3 border rounded-lg">
                    <span>{item.item}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">{item.status}</span>
                      <CheckCircleIcon className={`h-4 w-4 ${item.ok ? "text-green-500" : "text-red-500"}`} />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Create Ticket Dialog */}
      <Dialog open={isTicketDialogOpen} onOpenChange={setIsTicketDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Support Ticket</DialogTitle>
            <DialogDescription>Submit a new IT support request</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Title</label>
              <Input
                value={newTicket.title}
                onChange={(e) => setNewTicket({ ...newTicket, title: e.target.value })}
                placeholder="Brief description of the issue"
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Category</label>
              <Select
                value={newTicket.category}
                onValueChange={(value) => setNewTicket({ ...newTicket, category: value })}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hardware">Hardware</SelectItem>
                  <SelectItem value="software">Software</SelectItem>
                  <SelectItem value="network">Network</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="security">Security</SelectItem>
                  <SelectItem value="account">Account/Access</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Priority</label>
              <Select
                value={newTicket.priority}
                onValueChange={(value) => setNewTicket({ ...newTicket, priority: value as CreateITTicketInput['priority'] })}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Reported By</label>
              <Input
                value={newTicket.requested_by}
                onChange={(e) => setNewTicket({ ...newTicket, requested_by: e.target.value })}
                placeholder="Name or email of requester"
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Description</label>
              <Textarea
                value={newTicket.description}
                onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
                placeholder="Detailed description of the issue..."
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsTicketDialogOpen(false)}>Cancel</Button>
            <Button
              onClick={handleCreateTicket}
              disabled={createTicketMutation.isPending || !newTicket.title || !newTicket.category}
            >
              {createTicketMutation.isPending ? "Creating..." : "Submit Ticket"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
