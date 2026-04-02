import { useState, useMemo } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import {
  useTransportRoute,
  useCreateRouteStop,
  useDeleteRouteStop,
  useAssignStudentToRoute,
  useRemoveStudentFromRoute,
  useRouteAssignments,
} from "@/hooks/useTransport";
import { useStudents } from "@/hooks/useStudents";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import Box from "@mui/material/Box";

// Assign Students Dialog Component
export function AssignStudentsDialog({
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

// Route Stops Dialog Component
export function RouteStopsDialog({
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
