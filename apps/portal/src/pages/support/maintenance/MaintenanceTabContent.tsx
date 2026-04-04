import { TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import BuildIcon from "@mui/icons-material/Build";
import ApartmentIcon from "@mui/icons-material/Apartment";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ConstructionIcon from "@mui/icons-material/Construction";
import LightbulbIcon from "@mui/icons-material/Lightbulb";
import { format } from "date-fns";
import type { MaintenanceRequest, Facility } from "@/hooks/useMaintenance";
import Box from "@mui/material/Box";

// NOTE: Droplets and ThermometerSun are referenced in original but not imported from MUI.
// Keeping the same pattern as the original code.
declare const Droplets: React.ComponentType<{ sx?: object }>;
declare const ThermometerSun: React.ComponentType<{ sx?: object }>;

export function getStatusBadge(status: string) {
  switch (status) {
    case "completed":
      return <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Completed</Badge>;
    case "in_progress":
      return <Badge sx={{ bgcolor: 'primary.light', color: 'primary.main' }}>In Progress</Badge>;
    case "pending":
      return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>Pending</Badge>;
    case "on_hold":
      return <Badge sx={{ bgcolor: 'grey.100', color: 'text.primary' }}>On Hold</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

export function getPriorityBadge(priority: string) {
  switch (priority) {
    case "urgent":
      return <Badge variant="destructive">Urgent</Badge>;
    case "high":
      return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>High</Badge>;
    case "normal":
      return <Badge variant="outline">Normal</Badge>;
    case "low":
      return <Badge variant="secondary">Low</Badge>;
    default:
      return <Badge variant="outline">{priority}</Badge>;
  }
}

export function getCategoryIcon(category: string) {
  switch (category) {
    case "electrical":
      return <LightbulbIcon sx={{ height: 16, width: 16 }} />;
    case "plumbing":
      return <Droplets sx={{ height: 16, width: 16 }} />;
    case "hvac":
      return <ThermometerSun sx={{ height: 16, width: 16 }} />;
    case "structural":
      return <ApartmentIcon sx={{ height: 16, width: 16 }} />;
    default:
      return <ConstructionIcon sx={{ height: 16, width: 16 }} />;
  }
}

interface WorkOrdersTabProps {
  requests: MaintenanceRequest[] | undefined;
  requestsLoading: boolean;
  onUpdateStatus: (params: { requestId: string; status: string }) => void;
}

export function WorkOrdersTab({ requests, requestsLoading, onUpdateStatus }: WorkOrdersTabProps) {
  return (
    <TabsContent value="requests" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <BuildIcon sx={{ height: 20, width: 20 }} />
            Work Orders
          </CardTitle>
          <CardDescription>Maintenance requests and repairs</CardDescription>
        </CardHeader>
        <CardContent>
          {requestsLoading ? (
            <p>Loading requests...</p>
          ) : requests && requests.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {requests.map((request: MaintenanceRequest) => (
                <div
                  key={request.id}
                  className={`flex items-center justify-between p-4 border rounded-lg ${request.priority === "urgent" ? "border-red-200 bg-red-50" : ""}`}
                >
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                    <Box sx={{ mt: 0.5 }}>{getCategoryIcon(request.category)}</Box>
                    <div>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box component="h4" sx={{ fontWeight: 500 }}>{request.title}</Box>
                        {getStatusBadge(request.status)}
                        {getPriorityBadge(request.priority)}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {request.location} • {request.category}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        {format(new Date(request.created_at), "PP")}
                      </Box>
                    </div>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {request.status === "pending" && (
                      <Button
                        size="sm"
                        onClick={() => onUpdateStatus({ requestId: request.id, status: "in_progress" })}
                      >
                        Start Work
                      </Button>
                    )}
                    {request.status === "in_progress" && (
                      <Button
                        size="sm"
                        onClick={() => onUpdateStatus({ requestId: request.id, status: "completed" })}
                      >
                        <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                        Complete
                      </Button>
                    )}
                  </Box>
                </div>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <CheckCircleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, color: 'success.main' }} />
              <Box component="p" sx={{ fontWeight: 500 }}>No pending work orders</Box>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>All maintenance requests have been addressed</Box>
            </Box>
          )}
        </CardContent>
      </Card>
    </TabsContent>
  );
}

interface FacilitiesTabProps {
  facilities: Facility[] | undefined;
}

export function FacilitiesTab({ facilities }: FacilitiesTabProps) {
  return (
    <TabsContent value="facilities">
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ApartmentIcon sx={{ height: 20, width: 20 }} />
            Facility Management
          </CardTitle>
          <CardDescription>Buildings and infrastructure</CardDescription>
        </CardHeader>
        <CardContent>
          {facilities && facilities.length > 0 ? (
            <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
              {facilities.map((facility: Facility) => (
                <Box key={facility.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}>
                  <Box component="h4" sx={{ fontWeight: 500 }}>{facility.name}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{facility.type}</Box>
                  <Box sx={{ mt: 1, fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    {facility.capacity && (
                      <p>Capacity: {facility.capacity}</p>
                    )}
                    {facility.building && (
                      <Box component="p" sx={{ color: 'text.secondary' }}>Building: {facility.building}</Box>
                    )}
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
                    <Button size="sm" variant="outline" sx={{ flex: 1 }}>
                      Inspect
                    </Button>
                    <Button size="sm" variant="outline" sx={{ flex: 1 }}>
                      History
                    </Button>
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <ApartmentIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
              <p>No facilities registered</p>
            </Box>
          )}
        </CardContent>
      </Card>
    </TabsContent>
  );
}

export function ScheduleTab() {
  return (
    <TabsContent value="schedule">
      <Card>
        <CardHeader>
          <CardTitle>Preventive Maintenance Schedule</CardTitle>
          <CardDescription>Planned maintenance activities</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {[
              { task: "HVAC Filter Replacement", frequency: "Monthly", nextDue: "Jan 15, 2026" },
              { task: "Fire Extinguisher Inspection", frequency: "Quarterly", nextDue: "Jan 31, 2026" },
              { task: "Electrical System Check", frequency: "Bi-annually", nextDue: "Feb 28, 2026" },
              { task: "Roof Inspection", frequency: "Annually", nextDue: "Mar 15, 2026" },
              { task: "Plumbing System Flush", frequency: "Quarterly", nextDue: "Jan 20, 2026" },
            ].map((item) => (
              <Box key={item.task} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                <div>
                  <Box component="p" sx={{ fontWeight: 500 }}>{item.task}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{item.frequency}</Box>
                </div>
                <Box sx={{ textAlign: 'right' }}>
                  <Badge variant="outline">{item.nextDue}</Badge>
                </Box>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>
    </TabsContent>
  );
}

export function SuppliesTab() {
  return (
    <TabsContent value="inventory">
      <Card>
        <CardHeader>
          <CardTitle>Maintenance Supplies</CardTitle>
          <CardDescription>Tools and repair materials</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
            <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
              <ConstructionIcon sx={{ height: 24, width: 24, mb: 1 }} />
              Tools Inventory
            </Button>
            <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
              <LightbulbIcon sx={{ height: 24, width: 24, mb: 1 }} />
              Electrical Supplies
            </Button>
            <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
              <Droplets sx={{ height: 24, width: 24, mb: 1 }} />
              Plumbing Supplies
            </Button>
          </Box>
        </CardContent>
      </Card>
    </TabsContent>
  );
}
