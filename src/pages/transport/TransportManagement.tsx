import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DirectionsBusIcon from "@mui/icons-material/DirectionsBus";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

export default function TransportManagement() {
  const { toast } = useToast();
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
    queryKey: ["transport-routes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transport_routes")
        .select("id, route_name, driver_name, driver_phone, vehicle_number, capacity, fee_amount, created_at, updated_at")
        .order("route_name");
      if (error) throw error;
      return data;
    },
  });

  const addRouteMutation = useMutation({
    mutationFn: async (route: typeof newRoute) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Authentication Required",
          description: "Please log in to add routes.",
          variant: "destructive",
        });
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();

      const { data, error } = await supabase
        .from("transport_routes")
        .insert([{ ...route, tenant_id: profile?.tenant_id }])
        .select()
        .single();

      if (error) throw error;
      return data;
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
                routes?.map((route) => {
                  // Type guard for route object
                  if (!route || typeof route !== 'object') return null;
                  const r = route as {
                    id?: string;
                    route_name?: string;
                    driver_name?: string;
                    driver_phone?: string;
                    vehicle_number?: string;
                    capacity?: number;
                    fee_amount?: number;
                  };
                  return (
                    <TableRow key={r.id || Math.random()}>
                      <TableCell className="font-medium">{r.route_name || 'N/A'}</TableCell>
                      <TableCell>
                        {r.driver_name || 'N/A'}
                        <br />
                        <span className="text-sm text-muted-foreground">{r.driver_phone || 'N/A'}</span>
                      </TableCell>
                      <TableCell>{r.vehicle_number || 'N/A'}</TableCell>
                      <TableCell>{r.capacity ?? 'N/A'}</TableCell>
                      <TableCell>{r.fee_amount ?? 'N/A'}</TableCell>
                    </TableRow>
                  );
                }).filter(Boolean)
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
