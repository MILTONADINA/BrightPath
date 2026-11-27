import { TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import BuildIcon from "@mui/icons-material/Build";
import ApartmentIcon from "@mui/icons-material/Apartment";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ConstructionIcon from "@mui/icons-material/Construction";
import LightbulbIcon from "@mui/icons-material/Lightbulb";
import WaterDropIcon from "@mui/icons-material/WaterDrop";
import EventRepeatIcon from "@mui/icons-material/EventRepeat";
import { format } from "date-fns";
import type { MaintenanceRequest, Facility } from "@/hooks/useMaintenance";
import Box from "@mui/material/Box";
import { getStatusBadge, getPriorityBadge, getCategoryIcon } from "./MaintenanceTabContent.helpers";

interface WorkOrdersTabProps {
  requests: MaintenanceRequest[] | undefined;
  requestsLoading: boolean;
  onUpdateStatus: (params: {
    requestId: string;
    status: MaintenanceRequest['status'];
  }) => void;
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
                    <Button
                      size="sm"
                      variant="outline"
                      sx={{ flex: 1 }}
                      disabled
                      title="Facility inspection tooling coming soon"
                      aria-label="Inspect (coming soon)"
                    >
                      Inspect
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      sx={{ flex: 1 }}
                      disabled
                      title="Facility history coming soon"
                      aria-label="History (coming soon)"
                    >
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
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            <EventRepeatIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
            <Box component="p" sx={{ fontWeight: 500 }}>No preventive maintenance scheduled</Box>
            <Box component="p" sx={{ fontSize: '0.875rem' }}>
              Recurring maintenance scheduling coming soon
            </Box>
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
            <Button
              variant="outline"
              sx={{ height: 80, flexDirection: 'column' }}
              disabled
              title="Tools inventory coming soon"
              aria-label="Tools Inventory (coming soon)"
            >
              <ConstructionIcon sx={{ height: 24, width: 24, mb: 1 }} />
              Tools Inventory
            </Button>
            <Button
              variant="outline"
              sx={{ height: 80, flexDirection: 'column' }}
              disabled
              title="Electrical supplies inventory coming soon"
              aria-label="Electrical Supplies (coming soon)"
            >
              <LightbulbIcon sx={{ height: 24, width: 24, mb: 1 }} />
              Electrical Supplies
            </Button>
            <Button
              variant="outline"
              sx={{ height: 80, flexDirection: 'column' }}
              disabled
              title="Plumbing supplies inventory coming soon"
              aria-label="Plumbing Supplies (coming soon)"
            >
              <WaterDropIcon sx={{ height: 24, width: 24, mb: 1 }} />
              Plumbing Supplies
            </Button>
          </Box>
        </CardContent>
      </Card>
    </TabsContent>
  );
}
