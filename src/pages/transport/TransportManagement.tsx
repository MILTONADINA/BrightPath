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

export default function TransportManagement() {
  const { toast } = useToast();
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newRoute, setNewRoute] = useState({
    route_name: "",
    driver_name: "",
    driver_phone: "",
    vehicle_number: "",
    capacity: 0,
    fee_amount: 0,
  });

  const { data: routes, isLoading } = useQuery({
    queryKey: ["transport-routes", profile?.tenant_id],
    queryFn: () => fetchTransportRoutes(profile?.tenant_id),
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
      queryClient.invalidateQueries({ queryKey: ["transport-routes"] });
      toast({ title: "Route added successfully" });
      setIsDialogOpen(false);
      setNewRoute({
        route_name: "",
        driver_name: "",
        driver_phone: "",
        vehicle_number: "",
        capacity: 0,
        fee_amount: 0,
      });
    },
    onError: (error: Error) => {
      toast({ title: "Error adding route", description: error.message, variant: "destructive" });
    },
  });

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <DirectionsBusIcon className="h-8 w-8" />
            Transport Management
          </h1>
          <p className="text-muted-foreground">Manage school transport routes and assignments</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <AddIcon className="h-4 w-4 mr-2" />
              Add Route
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Route</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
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
                  value={newRoute.fee_amount}
                  onChange={(e) => setNewRoute({ ...newRoute, fee_amount: parseFloat(e.target.value) })}
                />
              </div>
              <Button onClick={() => addRouteMutation.mutate(newRoute)} className="w-full">
                Add Route
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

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
                  <TableCell colSpan={5} className="text-center">Loading...</TableCell>
                </TableRow>
              ) : routes?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center">No routes found</TableCell>
                </TableRow>
              ) : (
                routes?.map((route: TransportRoute) => (
                  <TableRow key={route.id}>
                    <TableCell className="font-medium">{route.route_name || 'N/A'}</TableCell>
                    <TableCell>
                      {route.driver_name || 'N/A'}
                      <br />
                      <span className="text-sm text-muted-foreground">{route.driver_phone || 'N/A'}</span>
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
    </div>
  );
}
