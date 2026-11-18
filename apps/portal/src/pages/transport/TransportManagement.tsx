import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DirectionsBusIcon from "@mui/icons-material/DirectionsBus";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/useToast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { fetchTransportRoutes, createTransportRoute, type TransportRoute } from "@/lib/api/transport";
import { fetchMyOrganizationId } from "@/lib/api/profile";
import { useAuth } from "@/contexts/AuthContext";
import Box from "@mui/material/Box";
import { AssignLearnerDialog } from "./custody/AssignLearnerDialog";

export default function TransportManagement() {
  const { toast } = useToast();
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [newRoute, setNewRoute] = useState({
    route_name: "",
    driver_name: "",
    driver_phone: "",
    vehicle_number: "",
    capacity: 0,
    // INV-MONEY-002: monthly_fee is @IsExactMoney — the fee stays as the TEXT
    // the admin typed and is converted once, at the API boundary. `parseFloat`
    // here produced NaN for an empty field and a JSON number for a filled one.
    fee_amount: "",
  });

  const { data: routes, isLoading } = useQuery({
    queryKey: ["transport-routes", profile?.tenant_id],
    queryFn: () => fetchTransportRoutes(profile?.tenant_id ?? undefined),
    enabled: !!profile?.tenant_id,
  });

  const addRouteMutation = useMutation({
    mutationFn: async (route: typeof newRoute) => {
      let orgId = profile?.organization_id;

      if (!orgId) {
        // Fetch explicit organization ID
        orgId = await fetchMyOrganizationId() as string;
      }

      // Fallback to tenant_id if orgId is still missing (assuming 1:1 map for simple tenants)
      if (!orgId && profile?.tenant_id) {
         orgId = profile.tenant_id;
      }

      if (!orgId) {
        throw new Error("Organization context missing");
      }

      // Map form state to API input
      return createTransportRoute({
        ...route,
        organization_id: orgId,
        // Map legacy fields if necessary, or ensure API handles them
        vehicle_registration: route.vehicle_number, // Mapping vehicle_number to vehicle_registration
      }, profile?.tenant_id || undefined);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      toast({ title: "Route added successfully" });
      setIsDialogOpen(false);
      setNewRoute({
        route_name: "",
        driver_name: "",
        driver_phone: "",
        vehicle_number: "",
        capacity: 0,
        fee_amount: "",
      });
    },
    onError: (error: Error) => {
      toast({ title: "Error adding route", description: error.message, variant: "destructive" });
    },
  });

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <DirectionsBusIcon sx={{ height: 32, width: 32 }} />
            Transport Management
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>Manage school transport routes and assignments</Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
        {/* US-38.3: trip-seat assignment; the server decides capacity and consent. */}
        <Button variant="outline" onClick={() => setAssignOpen(true)}>Assign learner</Button>
        <AssignLearnerDialog open={assignOpen} onClose={() => setAssignOpen(false)} />
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Add Route
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Route</DialogTitle>
            </DialogHeader>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div>
                <Label>Route Name</Label>
                <Input
                  value={newRoute.route_name}
                  onChange={(e) => setNewRoute({ ...newRoute, route_name: e.target.value })}
                />
              </div>
              <div>
                <Label>Driver Name</Label>
                <Input
                  value={newRoute.driver_name}
                  onChange={(e) => setNewRoute({ ...newRoute, driver_name: e.target.value })}
                />
              </div>
              <div>
                <Label>Driver Phone</Label>
                <Input
                  value={newRoute.driver_phone}
                  onChange={(e) => setNewRoute({ ...newRoute, driver_phone: e.target.value })}
                />
              </div>
              <div>
                <Label>Vehicle Number</Label>
                <Input
                  value={newRoute.vehicle_number}
                  onChange={(e) => setNewRoute({ ...newRoute, vehicle_number: e.target.value })}
                />
              </div>
              <div>
                <Label>Capacity</Label>
                <Input
                  type="number"
                  value={newRoute.capacity}
                  onChange={(e) => setNewRoute({ ...newRoute, capacity: parseInt(e.target.value) })}
                />
              </div>
              <div>
                <Label>Monthly Fee</Label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={newRoute.fee_amount}
                  onChange={(e) => setNewRoute({ ...newRoute, fee_amount: e.target.value })}
                />
              </div>
              <Button onClick={() => addRouteMutation.mutate(newRoute)} sx={{ width: '100%' }}>
                Add Route
              </Button>
            </Box>
          </DialogContent>
        </Dialog>
        </Box>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle>Transport Routes</CardTitle>
          <CardDescription>View and manage all transport routes</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Route Name</TableHead>
                <TableHead>Driver</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead>Capacity</TableHead>
                <TableHead>Monthly Fee</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} sx={{ textAlign: 'center' }}>Loading...</TableCell>
                </TableRow>
              ) : routes?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} sx={{ textAlign: 'center' }}>No routes found</TableCell>
                </TableRow>
              ) : (
                routes?.map((route: TransportRoute) => (
                  <TableRow key={route.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{route.route_name || 'N/A'}</TableCell>
                    <TableCell>
                      {route.driver_name || 'N/A'}
                      <br />
                      <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{route.driver_phone || 'N/A'}</Box>
                    </TableCell>
                    <TableCell>{route.vehicle_registration || 'N/A'}</TableCell>
                    <TableCell>{route.capacity ?? 'N/A'}</TableCell>
                    <TableCell>{route.monthly_fee ?? 'N/A'}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </Box>
  );
}
