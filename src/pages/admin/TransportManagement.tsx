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
import Box from "@mui/material/Box";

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
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Transport Management</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage school bus routes, stops, and student assignments
          </Box>
        </div>
        <Button onClick={handleOpenAddDialog}>
          <Plus sx={{ height: 16, width: 16, mr: 1 }} />
          Add Route
        </Button>
      </Box>

      {/* Stats Cards */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Routes</CardTitle>
            <Bus sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalRoutes || 0}</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Stops</CardTitle>
            <MapPin sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalStops || 0}</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
              Students Using
            </CardTitle>
            <Users sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {stats?.totalStudents || 0}
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
              Monthly Revenue
            </CardTitle>
            <DollarSign sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              KES {((stats?.monthlyRevenue || 0) / 1000).toFixed(0)}K
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Routes Table */}
      <Card>
        <CardHeader>
          <CardTitle>Routes</CardTitle>
          <CardDescription>Manage all transport routes</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              Loading routes...
            </Box>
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
                    <TableCell sx={{ fontWeight: 500 }}>{route.name}</TableCell>
                    <TableCell>{route.vehicle_number || "-"}</TableCell>
                    <TableCell>
                      {route.driver_name && (
                        <div>
                          <div>{route.driver_name}</div>
                          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {route.driver_phone}
                          </Box>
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
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setSelectedRoute(route.id)}
                          title="View stops"
                        >
                          <Eye sx={{ height: 16, width: 16 }} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setAssignStudentsRouteId(route.id)}
                          title="Assign students"
                        >
                          <PersonAddIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenEditDialog(route)}
                          title="Edit route"
                        >
                          <Pencil sx={{ height: 16, width: 16 }} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteConfirmRouteId(route.id)}
                          title="Delete route"
                        >
                          <Trash2 sx={{ height: 16, width: 16, color: 'error.main' }} />
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
                {routes?.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}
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
        <DialogContent sx={{ maxWidth: { sm: 'md' } }}>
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
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="name">Route Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Route A - North"
                value={routeForm.name}
                onChange={(e) =>
                  setRouteForm({ ...routeForm, name: e.target.value })
                }
              />
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                placeholder="Brief description of the route"
                value={routeForm.description}
                onChange={(e) =>
                  setRouteForm({ ...routeForm, description: e.target.value })
                }
              />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'grid', gap: 1 }}>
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
              </Box>
              <Box sx={{ display: 'grid', gap: 1 }}>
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
              </Box>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Label htmlFor="driver">Driver Name</Label>
                <Input
                  id="driver"
                  placeholder="John Doe"
                  value={routeForm.driver_name}
                  onChange={(e) =>
                    setRouteForm({ ...routeForm, driver_name: e.target.value })
                  }
                />
              </Box>
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Label htmlFor="phone">Driver Phone</Label>
                <Input
                  id="phone"
                  placeholder="+254..."
                  value={routeForm.driver_phone}
                  onChange={(e) =>
                    setRouteForm({ ...routeForm, driver_phone: e.target.value })
                  }
                />
              </Box>
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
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
            </Box>
          </Box>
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
                <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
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
              sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
            >
              {deleteRoute.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Box>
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
      <DialogContent sx={{ maxWidth: { sm: 'lg' }, maxHeight: '90vh' }}>
        <DialogHeader>
          <DialogTitle>Assign Students to Route</DialogTitle>
          <DialogDescription>
            Manage student assignments for <strong>{routeName}</strong>
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="assign" sx={{ width: '100%' }}>
          <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <TabsTrigger value="assign">Assign New</TabsTrigger>
            <TabsTrigger value="current">
              Current ({assignments?.length || 0})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="assign" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ position: 'relative' }}>
              <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search students..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ pl: 4.5 }}
              />
            </Box>

            <ScrollArea sx={{ height: '250px', border: 1, borderColor: 'divider', borderRadius: 1, p: 1 }}>
              {studentsLoading ? (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                  <CircularProgress sx={{ height: 24, width: 24, animation: 'spin 1s linear infinite' }} />
                </Box>
              ) : filteredStudents.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <Users sx={{ height: 32, width: 32, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <Box component="p" sx={{ fontSize: '0.875rem' }}>
                    {searchQuery
                      ? "No students found"
                      : "All students are already assigned"}
                  </Box>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  {filteredStudents.map((student) => (
                    <Box
                      key={student.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1, borderRadius: '6px', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
                      onClick={() => handleToggleStudent(student.id)}
                    >
                      <Checkbox
                        checked={selectedStudents.includes(student.id)}
                        onCheckedChange={() => handleToggleStudent(student.id)}
                      />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box component="p" sx={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {student.first_name} {student.last_name}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {student.admission_number}
                        </Box>
                      </Box>
                    </Box>
                  ))}
                </Box>
              )}
            </ScrollArea>

            {selectedStudents.length > 0 && (
              <Button
                onClick={handleAssignStudents}
                disabled={assignMutation.isPending}
                sx={{ width: '100%' }}
              >
                {assignMutation.isPending && (
                  <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                )}
                Assign {selectedStudents.length} Student(s)
              </Button>
            )}
          </TabsContent>

          <TabsContent value="current" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <ScrollArea sx={{ height: '300px' }}>
              {assignments?.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <Users sx={{ height: 32, width: 32, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No students assigned to this route</p>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {assignments?.map((assignment) => (
                    <Box
                      key={assignment.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>
                          {assignment.student?.first_name} {assignment.student?.last_name}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {assignment.student?.admission_number}
                        </Box>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveStudent(assignment.id)}
                        disabled={removeMutation.isPending}
                      >
                        <CloseIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                      </Button>
                    </Box>
                  ))}
                </Box>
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
      <DialogContent sx={{ maxWidth: { sm: 'lg' } }}>
        <DialogHeader>
          <DialogTitle>Route Stops</DialogTitle>
          <DialogDescription>
            Manage pickup and dropoff stops for this route
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', gap: 1 }}>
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
              sx={{ width: 112 }}
            />
            <Button onClick={handleAddStop} disabled={createStop.isPending}>
              <Plus sx={{ height: 16, width: 16 }} />
            </Button>
          </Box>

          <Box sx={{ maxHeight: '16rem', display: 'flex', flexDirection: 'column', gap: 1, overflow: 'auto' }}>
            {stops?.map((stop, index) => (
              <Box
                key={stop.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Badge variant="outline">{index + 1}</Badge>
                  <div>
                    <Box sx={{ fontWeight: 500 }}>{stop.name}</Box>
                    <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {stop.pickup_time || "No time set"}
                    </Box>
                  </div>
                </Box>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => deleteStop.mutate(stop.id)}
                  disabled={deleteStop.isPending}
                >
                  <Trash2 sx={{ height: 16, width: 16 }} />
                </Button>
              </Box>
            ))}
            {stops?.length === 0 && (
              <Box sx={{ textAlign: 'center', py: 2, color: 'text.secondary' }}>
                No stops added yet
              </Box>
            )}
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
