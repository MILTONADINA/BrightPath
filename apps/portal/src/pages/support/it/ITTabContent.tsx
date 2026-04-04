import { TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DesktopWindowsIcon from "@mui/icons-material/DesktopWindows";
import HelpIcon from "@mui/icons-material/Help";
import LaptopIcon from "@mui/icons-material/Laptop";
import SecurityIcon from "@mui/icons-material/Security";
import WarningIcon from "@mui/icons-material/Warning";
import WifiIcon from "@mui/icons-material/Wifi";
import { format } from "date-fns";
import type { ITTicket, ITDevice } from "@/hooks/useITSupport";
import Box from "@mui/material/Box";

// NOTE: ServerIcon is referenced in original but not imported from MUI.
declare const ServerIcon: React.ComponentType<{ sx?: object }>;

export function getStatusBadge(status: string) {
  switch (status) {
    case "resolved": return <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Resolved</Badge>;
    case "in_progress": return <Badge sx={{ bgcolor: 'primary.light', color: 'primary.main' }}>In Progress</Badge>;
    case "open": return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>Open</Badge>;
    case "on_hold": return <Badge sx={{ bgcolor: 'grey.100', color: 'text.primary' }}>On Hold</Badge>;
    default: return <Badge variant="secondary">{status}</Badge>;
  }
}

export function getPriorityBadge(priority: string) {
  switch (priority) {
    case "critical": return <Badge variant="destructive">Critical</Badge>;
    case "high": return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>High</Badge>;
    case "normal": return <Badge variant="outline">Normal</Badge>;
    case "low": return <Badge variant="secondary">Low</Badge>;
    default: return <Badge variant="outline">{priority}</Badge>;
  }
}

export function getCategoryIcon(category: string) {
  switch (category) {
    case "hardware": return <LaptopIcon sx={{ height: 16, width: 16 }} />;
    case "network": return <WifiIcon sx={{ height: 16, width: 16 }} />;
    case "software": return <DesktopWindowsIcon sx={{ height: 16, width: 16 }} />;
    case "security": return <SecurityIcon sx={{ height: 16, width: 16 }} />;
    case "server": return <ServerIcon sx={{ height: 16, width: 16 }} />;
    default: return <HelpIcon sx={{ height: 16, width: 16 }} />;
  }
}

interface TicketsTabProps {
  tickets: ITTicket[] | undefined;
  ticketsLoading: boolean;
  onUpdateStatus: (params: { ticketId: string; status: string }) => void;
}

export function TicketsTab({ tickets, ticketsLoading, onUpdateStatus }: TicketsTabProps) {
  return (
    <TabsContent value="tickets" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <HelpIcon sx={{ height: 20, width: 20 }} />
            Support Tickets
          </CardTitle>
          <CardDescription>IT helpdesk requests</CardDescription>
        </CardHeader>
        <CardContent>
          {ticketsLoading ? (
            <p>Loading tickets...</p>
          ) : tickets && tickets.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {tickets.map((ticket: ITTicket) => (
                <div
                  key={ticket.id}
                  className={`flex items-center justify-between p-4 border rounded-lg ${ticket.priority === "critical" ? "border-red-200 bg-red-50" : ""}`}
                >
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                    <Box sx={{ mt: 0.5 }}>{getCategoryIcon(ticket.category)}</Box>
                    <div>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box component="h4" sx={{ fontWeight: 500 }}>{ticket.title}</Box>
                        {getStatusBadge(ticket.status)}
                        {getPriorityBadge(ticket.priority)}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {ticket.category} • Ticket #{ticket.id.slice(0, 8)}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        {format(new Date(ticket.created_at), "PP p")}
                      </Box>
                    </div>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {ticket.status === "open" && (
                      <Button size="sm" onClick={() => onUpdateStatus({ ticketId: ticket.id, status: "in_progress" })}>
                        Start Work
                      </Button>
                    )}
                    {ticket.status === "in_progress" && (
                      <Button size="sm" onClick={() => onUpdateStatus({ ticketId: ticket.id, status: "resolved" })}>
                        <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                        Resolve
                      </Button>
                    )}
                  </Box>
                </div>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <CheckCircleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, color: 'success.main' }} />
              <Box component="p" sx={{ fontWeight: 500 }}>No open tickets</Box>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>All support requests have been resolved</Box>
            </Box>
          )}
        </CardContent>
      </Card>
    </TabsContent>
  );
}

interface DevicesTabProps {
  devices: ITDevice[] | undefined;
}

export function DevicesTab({ devices }: DevicesTabProps) {
  return (
    <TabsContent value="devices">
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <LaptopIcon sx={{ height: 20, width: 20 }} />
            Device Inventory
          </CardTitle>
          <CardDescription>Managed IT assets</CardDescription>
        </CardHeader>
        <CardContent>
          {devices && devices.length > 0 ? (
            <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
              {devices.map((device: ITDevice) => (
                <Box key={device.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <Box component="h4" sx={{ fontWeight: 500 }}>{device.name}</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textTransform: 'capitalize' }}>{device.type}</Box>
                    </div>
                    <Badge variant={device.status === "active" ? "default" : "secondary"}>
                      {device.status}
                    </Badge>
                  </Box>
                  <Box sx={{ mt: 1, fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    {device.asset_tag && <Box component="p" sx={{ color: 'text.secondary' }}>Asset: {device.asset_tag}</Box>}
                    {device.assigned_to && <Box component="p" sx={{ color: 'text.secondary' }}>Assigned: {device.assigned_to}</Box>}
                    {device.location && <Box component="p" sx={{ color: 'text.secondary' }}>Location: {device.location}</Box>}
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <LaptopIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
              <p>No devices registered</p>
            </Box>
          )}
        </CardContent>
      </Card>
    </TabsContent>
  );
}

export function NetworkTab() {
  return (
    <TabsContent value="network">
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <WifiIcon sx={{ height: 20, width: 20 }} />
            Network Status
          </CardTitle>
          <CardDescription>Connectivity and infrastructure</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' }, display: 'grid', gap: 2 }}>
            {[
              { name: "Main Internet", status: "online", speed: "100 Mbps", uptime: "99.9%" },
              { name: "Backup Line", status: "online", speed: "50 Mbps", uptime: "99.8%" },
              { name: "Staff WiFi", status: "online", clients: 45, uptime: "99.9%" },
              { name: "Student WiFi", status: "online", clients: 285, uptime: "99.5%" },
            ].map((network) => (
              <Box key={network.name} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Box component="h4" sx={{ fontWeight: 500 }}>{network.name}</Box>
                  <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>
                    <Box component="span" sx={{ mr: 0.5 }}>●</Box> {network.status}
                  </Badge>
                </Box>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  {network.speed && <p>Speed: {network.speed}</p>}
                  {network.clients && <p>Connected: {network.clients} devices</p>}
                  <p>Uptime: {network.uptime}</p>
                </Box>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>
    </TabsContent>
  );
}

export function SecurityTab() {
  return (
    <TabsContent value="security">
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <SecurityIcon sx={{ height: 20, width: 20 }} />
            Security Overview
          </CardTitle>
          <CardDescription>System security and compliance</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
            <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
              <SecurityIcon sx={{ height: 24, width: 24, mb: 1 }} />
              Security Audit
            </Button>
            <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
              <WarningIcon sx={{ height: 24, width: 24, mb: 1 }} />
              Threat Alerts
            </Button>
            <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
              <DesktopWindowsIcon sx={{ height: 24, width: 24, mb: 1 }} />
              Access Logs
            </Button>
          </Box>
          <Box sx={{ mt: 3, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box component="h4" sx={{ fontWeight: 500 }}>Security Status</Box>
            {[
              { item: "Firewall", status: "Active", ok: true },
              { item: "Antivirus Definitions", status: "Up to date", ok: true },
              { item: "SSL Certificates", status: "Valid (180 days)", ok: true },
              { item: "Last Backup", status: "Today 03:00 AM", ok: true },
              { item: "Password Policy", status: "Enforced", ok: true },
            ].map((item) => (
              <Box key={item.item} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                <span>{item.item}</span>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{item.status}</Box>
                  <CheckCircleIcon className={`h-4 w-4 ${item.ok ? "text-green-500" : "text-red-500"}`} />
                </Box>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>
    </TabsContent>
  );
}
