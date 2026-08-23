import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DesktopWindowsIcon from "@mui/icons-material/DesktopWindows";
import DnsIcon from "@mui/icons-material/Dns";
import WarningIcon from "@mui/icons-material/Warning";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";

import {
  useITStats,
  useITTickets,
  useITDevices,
  useCreateITTicket,
  useUpdateITTicketStatus,
  CreateITTicketInput,
} from "@/hooks/useITSupport";

import Box from "@mui/material/Box";
import { TicketDialog } from "./TicketDialog";
import { TicketsTab, DevicesTab, NetworkTab, SecurityTab } from "./ITTabContent";
import { ErrorState } from "@/components/shared/ErrorState";

export default function ITSupportDashboard() {
  const [activeTab, setActiveTab] = useState("tickets");
  const [isTicketDialogOpen, setIsTicketDialogOpen] = useState(false);
  const [newTicket, setNewTicket] = useState<CreateITTicketInput>({
    title: "",
    category: "",
    priority: "normal",
    description: "",
  });

  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useITStats();
  const { data: tickets, isLoading: ticketsLoading, error: ticketsError, refetch: refetchTickets } = useITTickets(30);
  const { data: devices, error: devicesError, refetch: refetchDevices } = useITDevices();

  const createTicketMutation = useCreateITTicket();
  const updateStatusMutation = useUpdateITTicketStatus();
  // INV-TRUTH-001: rejected IT reads are not zero tickets/devices and must not
  // flow into the same UI as genuinely empty operational records.
  const readError = statsError || ticketsError || devicesError;
  if (readError) return <ErrorState error={readError} retry={() => void Promise.all([refetchStats(), refetchTickets(), refetchDevices()])} />;


  const handleCreateTicket = () => {
    // The requester is always the authenticated JWT user (set server-side as an
    // anti-spoof invariant) — never client-supplied. We therefore send no
    // requested_by field; including it would be rejected by the backend's
    // forbidNonWhitelisted ValidationPipe (400).
    createTicketMutation.mutate(newTicket, {
      onSuccess: () => {
        setIsTicketDialogOpen(false);
        setNewTicket({ title: "", category: "", priority: "normal", description: "" });
      },
    });
  };

  const statCards = [
    { label: "Open Tickets", value: stats?.openTickets || 0, icon: AccessTimeIcon, color: "warning.main" },
    { label: "Resolved Today", value: stats?.resolvedToday || 0, icon: CheckCircleIcon, color: "success.main" },
    { label: "Active Devices", value: stats?.activeDevices || 0, icon: DesktopWindowsIcon, color: "info.main" },
    { label: "Critical Issues", value: stats?.criticalIssues || 0, icon: WarningIcon, color: "error.main" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>IT Support Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>Helpdesk, device management, and network monitoring</Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline" onClick={() => setActiveTab("network")}>
            <DnsIcon sx={{ mr: 1, height: 16, width: 16 }} />
            System Status
          </Button>
          <Button onClick={() => setIsTicketDialogOpen(true)}>
            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            New Ticket
          </Button>
        </Box>
      </Box>

      {/* Critical Alert */}
      {stats?.criticalIssues && stats.criticalIssues > 0 && (
        <Card sx={{ bgcolor: 'error.light', border: 1, borderColor: 'error.light' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'error.main' }}>
              <WarningIcon sx={{ height: 20, width: 20 }} />
              {stats.criticalIssues} Critical Issue{stats.criticalIssues > 1 ? "s" : ""} Open
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" sx={{ bgcolor: 'background.paper' }} onClick={() => setActiveTab("tickets")}>View Critical</Button>
          </CardContent>
        </Card>
      )}

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon sx={{ fontSize: 16, color: stat.color }} />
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
          <TabsTrigger value="tickets">Support Tickets</TabsTrigger>
          <TabsTrigger value="devices">Device Inventory</TabsTrigger>
          <TabsTrigger value="network">Network</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        <TicketsTab
          tickets={tickets}
          ticketsLoading={ticketsLoading}
          onUpdateStatus={updateStatusMutation.mutate}
        />
        <DevicesTab devices={devices} />
        <NetworkTab />
        <SecurityTab />
      </Tabs>

      <TicketDialog
        open={isTicketDialogOpen}
        onOpenChange={setIsTicketDialogOpen}
        newTicket={newTicket}
        setNewTicket={setNewTicket}
        onCreate={handleCreateTicket}
        isPending={createTicketMutation.isPending}
      />
    </Box>
  );
}
