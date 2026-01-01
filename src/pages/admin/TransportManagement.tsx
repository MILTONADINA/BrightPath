import { useState, useMemo } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import CloseIcon from "@mui/icons-material/Close";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import SearchIcon from "@mui/icons-material/Search";
import {
  useTransportRoutes,
  useTransportRoute,
  useCreateTransportRoute,
  useUpdateTransportRoute,
  useDeleteTransportRoute,
  useCreateRouteStop,
  useDeleteRouteStop,
  useTransportStats,
  useAssignStudentToRoute,
  useRemoveStudentFromRoute,
  useRouteAssignments,
} from "@/hooks/useTransport";
import { useStudents } from "@/hooks/useStudents";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

interface RouteFormData {
  name: string;
  description: string;
  vehicle_number: string;
  driver_name: string;
  driver_phone: string;
  capacity: number;
  monthly_fee: number;
}

const defaultRouteForm: RouteFormData = {
  name: "",
  description: "",
  vehicle_number: "",
  driver_name: "",
  driver_phone: "",
  capacity: 40,
  monthly_fee: 3000,
};

interface TransportRoute {
  id: string;
  name?: string;
  description?: string;
  vehicle_number?: string;
  driver_name?: string;
  driver_phone?: string;
  capacity?: number;
  monthly_fee?: number;
  is_active?: boolean;
  current_passengers?: number;
}

export default function TransportManagement() {
  const { data: routes, isLoading } = useTransportRoutes();
  const { data: stats } = useTransportStats();
  const createRoute = useCreateTransportRoute();
  const updateRoute = useUpdateTransportRoute();
  const deleteRoute = useDeleteTransportRoute();

  const [selectedRoute, setSelectedRoute] = useState<string | null>(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingRouteId, setEditingRouteId] = useState<string | null>(null);
  const [assignStudentsRouteId, setAssignStudentsRouteId] = useState<string | null>(null);
  const [deleteConfirmRouteId, setDeleteConfirmRouteId] = useState<string | null>(null);
  const [routeForm, setRouteForm] = useState<RouteFormData>(defaultRouteForm);

  const handleOpenAddDialog = () => {
    setEditingRouteId(null);
    setRouteForm(defaultRouteForm);
    setIsAddDialogOpen(true);
  };

  const handleOpenEditDialog = (route: TransportRoute) => {
    setEditingRouteId(route.id);
    setRouteForm({
      name: route.name || "",
      description: route.description || "",
      vehicle_number: route.vehicle_number || "",
      driver_name: route.driver_name || "",
      driver_phone: route.driver_phone || "",
      capacity: route.capacity || 40,
      monthly_fee: route.monthly_fee || 3000,
    });
    setIsAddDialogOpen(true);
  };

  const handleSubmitRoute = () => {
    if (editingRouteId) {
      updateRoute.mutate(
        { id: editingRouteId, ...routeForm },
        {
          onSuccess: () => {
            setIsAddDialogOpen(false);
            setEditingRouteId(null);
            setRouteForm(defaultRouteForm);
            toast.success("Route updated successfully");
          },
        }
      );
    } else {
      createRoute.mutate(routeForm, {
        onSuccess: () => {
          setIsAddDialogOpen(false);
          setRouteForm(defaultRouteForm);
          toast.success("Route created successfully");
        },
      });
    }
  };

  const handleDeleteRoute = () => {
    if (deleteConfirmRouteId) {
      deleteRoute.mutate(deleteConfirmRouteId, {
        onSuccess: () => {
          setDeleteConfirmRouteId(null);
          toast.success("Route deleted successfully");
        },
      });
    }
  };

  const handleToggleActive = (routeId: string, currentStatus: boolean) => {
    updateRoute.mutate({ id: routeId, is_active: !currentStatus });
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Transport Management</h1>
          <p className="text-muted-foreground">
            Manage school bus routes, stops, and student assignments
          </p>
        </div>
        <Button onClick={handleOpenAddDialog}>
          <Plus className="h-4 w-4 mr-2" />
          Add Route
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Routes</CardTitle>
            <Bus className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalRoutes || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Stops</CardTitle>
            <MapPin className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalStops || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Students Using
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats?.totalStudents || 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Monthly Revenue
            </CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              KES {((stats?.monthlyRevenue || 0) / 1000).toFixed(0)}K
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Routes Table */}
      <Card>
        <CardHeader>
          <CardTitle>Routes</CardTitle>
          <CardDescription>Manage all transport routes</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              Loading routes...
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Route Name</TableHead>
                  <TableHead>Vehicle</TableHead>
                  <TableHead>Driver</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead>Students</TableHead>
                  <TableHead>Fee</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {routes?.map((route) => (
                  <TableRow key={route.id}>
                    <TableCell className="font-medium">{route.name}</TableCell>
                    <TableCell>{route.vehicle_number || "-"}</TableCell>
                    <TableCell>
                      {route.driver_name && (
                        <div>
                          <div>{route.driver_name}</div>
                          <div className="text-sm text-muted-foreground">
                            {route.driver_phone}
                          </div>
                        </div>
                      )}
                    </TableCell>
                    <TableCell>{route.capacity}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          route.current_passengers >= route.capacity
                            ? "destructive"
                            : "secondary"
                        }
                      >
                        {route.current_passengers}/{route.capacity}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      KES {route.monthly_fee?.toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={route.is_active}
                        onCheckedChange={() =>
                          handleToggleActive(route.id, route.is_active)
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setSelectedRoute(route.id)}
                          title="View stops"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setAssignStudentsRouteId(route.id)}
                          title="Assign students"
                        >
                          <PersonAddIcon className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenEditDialog(route)}
                          title="Edit route"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteConfirmRouteId(route.id)}
                          title="Delete route"
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {routes?.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="text-center py-8 text-muted-foreground"
                    >
                      No routes found. Create your first route to get started.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Route Stops Dialog */}
      {selectedRoute && (
        <RouteStopsDialog
          routeId={selectedRoute}
          onClose={() => setSelectedRoute(null)}
        />
      )}

      {/* Add/Edit Route Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingRouteId ? "Edit Route" : "Create New Route"}
            </DialogTitle>
            <DialogDescription>
              {editingRouteId
                ? "Update route details"
                : "Add a new transport route for students"}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Route Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Route A - North"
                value={routeForm.name}
                onChange={(e) =>
                  setRouteForm({ ...routeForm, name: e.target.value })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                placeholder="Brief description of the route"
                value={routeForm.description}
                onChange={(e) =>
                  setRouteForm({ ...routeForm, description: e.target.value })
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="vehicle">Vehicle Number</Label>
                <Input
                  id="vehicle"
                  placeholder="KAA 123B"
                  value={routeForm.vehicle_number}
                  onChange={(e) =>
                    setRouteForm({
                      ...routeForm,
                      vehicle_number: e.target.value,
                    })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="capacity">Capacity</Label>
                <Input
                  id="capacity"
                  type="number"
                  value={routeForm.capacity}
                  onChange={(e) =>
                    setRouteForm({
                      ...routeForm,
                      capacity: parseInt(e.target.value) || 40,
                    })
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="driver">Driver Name</Label>
                <Input
                  id="driver"
                  placeholder="John Doe"
                  value={routeForm.driver_name}
                  onChange={(e) =>
                    setRouteForm({ ...routeForm, driver_name: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="phone">Driver Phone</Label>
                <Input
                  id="phone"
                  placeholder="+254..."
                  value={routeForm.driver_phone}
                  onChange={(e) =>
                    setRouteForm({ ...routeForm, driver_phone: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="fee">Monthly Fee (KES)</Label>
              <Input
                id="fee"
                type="number"
                value={routeForm.monthly_fee}
                onChange={(e) =>
                  setRouteForm({
                    ...routeForm,
                    monthly_fee: parseInt(e.target.value) || 0,
                  })
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsAddDialogOpen(false);
                setEditingRouteId(null);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitRoute}
              disabled={createRoute.isPending || updateRoute.isPending || !routeForm.name}
            >
              {(createRoute.isPending || updateRoute.isPending) && (
                <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
              )}
              {editingRouteId ? "Update Route" : "Create Route"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Students Dialog */}
      {assignStudentsRouteId && (
        <AssignStudentsDialog
          routeId={assignStudentsRouteId}
          routeName={routes?.find((r) => r.id === assignStudentsRouteId)?.name || ""}
          onClose={() => setAssignStudentsRouteId(null)}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={!!deleteConfirmRouteId}
        onOpenChange={() => setDeleteConfirmRouteId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Route</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this route? All assigned students
              will be unassigned. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteRoute}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteRoute.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// Assign Students Dialog Component
function AssignStudentsDialog({
  routeId,
  routeName,
  onClose,
}: {
  routeId: string;
  routeName: string;
  onClose: () => void;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);

  const { data: students, isLoading: studentsLoading } = useStudents();
  const { data: assignments } = useRouteAssignments(routeId);
  const assignMutation = useAssignStudentToRoute();
  const removeMutation = useRemoveStudentFromRoute();

  // Get IDs of students already assigned
  const assignedStudentIds = useMemo(() => {
    return new Set(assignments?.map((a) => a.student_id) || []);
  }, [assignments]);

  // Filter students based on search
  const filteredStudents = useMemo(() => {
    if (!students) return [];
    return students.filter((student) => {
      if (assignedStudentIds.has(student.id)) return false;
      if (searchQuery) {
        const search = searchQuery.toLowerCase();
        const fullName = `${student.first_name || ""} ${student.last_name || ""}`.toLowerCase();
        const admNo = (student.admission_number || "").toLowerCase();
        return fullName.includes(search) || admNo.includes(search);
      }
      return true;
    });
  }, [students, searchQuery, assignedStudentIds]);

  const handleToggleStudent = (studentId: string) => {
    setSelectedStudents((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleAssignStudents = async () => {
    for (const studentId of selectedStudents) {
      await assignMutation.mutateAsync({ route_id: routeId, student_id: studentId });
    }
    setSelectedStudents([]);
    toast.success(`Assigned ${selectedStudents.length} student(s) to route`);
  };

  const handleRemoveStudent = async (assignmentId: string) => {
    await removeMutation.mutateAsync(assignmentId);
    toast.success("Student removed from route");
  };

  return (
    <Dialog open={true} onOpenChange={() => onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Assign Students to Route</DialogTitle>
          <DialogDescription>
            Manage student assignments for <strong>{routeName}</strong>
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="assign" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="assign">Assign New</TabsTrigger>
            <TabsTrigger value="current">
              Current ({assignments?.length || 0})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="assign" className="space-y-4">
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search students..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            <ScrollArea className="h-[250px] border rounded-md p-2">
              {studentsLoading ? (
                <div className="flex items-center justify-center h-full">
                  <CircularProgress className="h-6 w-6 animate-spin" />
                </div>
              ) : filteredStudents.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">
                    {searchQuery
                      ? "No students found"
                      : "All students are already assigned"}
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  {filteredStudents.map((student) => (
                    <div
                      key={student.id}
                      className="flex items-center gap-3 p-2 hover:bg-muted rounded-md cursor-pointer"
                      onClick={() => handleToggleStudent(student.id)}
                    >
                      <Checkbox
                        checked={selectedStudents.includes(student.id)}
                        onCheckedChange={() => handleToggleStudent(student.id)}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">
                          {student.first_name} {student.last_name}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {student.admission_number}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>

            {selectedStudents.length > 0 && (
              <Button
                onClick={handleAssignStudents}
                disabled={assignMutation.isPending}
                className="w-full"
              >
                {assignMutation.isPending && (
                  <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                )}
                Assign {selectedStudents.length} Student(s)
              </Button>
            )}
          </TabsContent>

          <TabsContent value="current" className="space-y-4">
            <ScrollArea className="h-[300px]">
              {assignments?.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>No students assigned to this route</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {assignments?.map((assignment) => (
                    <div
                      key={assignment.id}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div>
                        <p className="font-medium">
                          {assignment.student?.first_name} {assignment.student?.last_name}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {assignment.student?.admission_number}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveStudent(assignment.id)}
                        disabled={removeMutation.isPending}
                      >
                        <CloseIcon className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RouteStopsDialog({
  routeId,
  onClose,
}: {
  routeId: string;
  onClose: () => void;
}) {
  const { data: route } = useTransportRoute(routeId);
  const stops = route?.stops || [];
  const createStop = useCreateRouteStop();
  const deleteStop = useDeleteRouteStop();
  const [newStop, setNewStop] = useState({
    name: "",
    pickup_time: "",
    dropoff_time: "",
  });

  const handleAddStop = () => {
    if (!newStop.name) return;
    createStop.mutate(
      {
        route_id: routeId,
        name: newStop.name,
        pickup_time: newStop.pickup_time || undefined,
        dropoff_time: newStop.dropoff_time || undefined,
        stop_order: (stops?.length || 0) + 1,
      },
      {
        onSuccess: () => {
          setNewStop({ name: "", pickup_time: "", dropoff_time: "" });
        },
      }
    );
  };

  return (
    <Dialog open={true} onOpenChange={() => onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Route Stops</DialogTitle>
          <DialogDescription>
            Manage pickup and dropoff stops for this route
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="Stop name"
              value={newStop.name}
              onChange={(e) => setNewStop({ ...newStop, name: e.target.value })}
            />
            <Input
              type="time"
              placeholder="Pickup"
              value={newStop.pickup_time}
              onChange={(e) =>
                setNewStop({ ...newStop, pickup_time: e.target.value })
              }
              className="w-28"
            />
            <Button onClick={handleAddStop} disabled={createStop.isPending}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          <div className="space-y-2 max-h-64 overflow-auto">
            {stops?.map((stop, index) => (
              <div
                key={stop.id}
                className="flex items-center justify-between p-3 border rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <Badge variant="outline">{index + 1}</Badge>
                  <div>
                    <div className="font-medium">{stop.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {stop.pickup_time || "No time set"}
                    </div>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => deleteStop.mutate(stop.id)}
                  disabled={deleteStop.isPending}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            {stops?.length === 0 && (
              <div className="text-center py-4 text-muted-foreground">
                No stops added yet
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
